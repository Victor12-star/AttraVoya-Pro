import { randomBytes } from 'node:crypto';
import { z } from 'zod';

import {
  AuthenticationError,
  NotFoundError,
  ProviderResponseError,
  ServiceUnavailableError,
  ValidationError,
} from '../../errors/app-error.js';
import { createSessionBoundIdentity } from '../../hooks/session-bound-identity.js';
import { baggageOptionSelectionsSchema } from '../../integrations/flights/flight-baggage-preview.js';
import { passengerDraftSchema } from '../../integrations/flights/flight-passenger-draft.js';

import { createTripSpendingSnapshotService } from '../trips/trip-spending-snapshot.js';
import { createTripSpendingSnapshotRepository } from '../trips/trip-spending-snapshot.repository.js';
import { previewFlightBudget, previewSavedTripFlight } from '../planner/flight-budget-preview.js';
import { flightSearchSchema } from './flights.schema.js';

// Bound request frequency, opaque reference formats, stored offers and reference lifetime.
const RATE_LIMIT = Object.freeze({ max: 10, timeWindow: '1 minute' });
const referenceSchema = z.object({ reference: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).strict();
const passengerRequestSchema = passengerDraftSchema
  .extend({
    ...referenceSchema.shape,
    baggageSelections: baggageOptionSelectionsSchema.optional(),
  })
  .strict();
const MAX_REFERENCES = 1000;
const MAX_SESSION_REFERENCES = 40;
const MAX_RESULTS = 20;
const TTL_MS = 5 * 60_000;

// Reject responses that cross the isolated, non-bookable provider boundary.
function assertSandbox(value) {
  if (value?.provider !== 'duffel' || value.mode !== 'TEST' || value.bookable !== false) {
    throw new ProviderResponseError('Unexpected flight sandbox result.');
  }
}

// References belong to both the authenticated user and the exact session that created them.
function sameIdentity(a, b) {
  return a.userId === b.userId && a.sessionId === b.sessionId;
}

// Project a restricted public view rather than exposing supplier IDs or internal snapshots.
function publicOffer(offer) {
  assertSandbox(offer);
  return {
    provider: 'duffel',
    mode: 'TEST',
    bookable: false,
    totalAmount: offer.totalAmount,
    currency: offer.currency,
    expiresAt: offer.expiresAt,
    slices: offer.slices.map((slice) => ({
      segments: slice.segments.map((segment) => ({
        origin: segment.origin,
        destination: segment.destination,
        operatingCarrier: segment.operatingCarrier,
        departingAt: segment.departingAt,
        arrivingAt: segment.arrivingAt,
      })),
    })),
  };
}

/** Test-only, process-local bridge. No booking, payment or passenger data retention. */
export async function isolatedFlightReviewRoutes(
  app,
  {
    provider,
    sessionRepository,
    admitSearch,
    integrationTestOnly,
    itinerary = /** @type {any} */ (undefined),
    tripClient = undefined,
    resolveBudget = /** @type {Function | undefined} */ (undefined),
    now = Date.now,
  },
) {
  // Registration requires both the test environment and explicit caller opt-in.
  if (process.env.NODE_ENV !== 'test' || integrationTestOnly !== true) {
    throw new Error('Flight review requires explicit test-only registration.');
  }
  if (
    typeof provider?.search !== 'function' ||
    typeof provider?.refreshOffer !== 'function' ||
    typeof provider?.validatePassengers !== 'function' ||
    typeof provider?.listBaggageOptions !== 'function' ||
    typeof provider?.previewBaggageOptions !== 'function' ||
    typeof admitSearch !== 'function' ||
    typeof now !== 'function'
  ) {
    throw new TypeError('Flight review dependencies are required.');
  }

  // Optional budget preview uses the existing trip snapshot service rather than client-supplied totals.
  const readTrip = tripClient
    ? createTripSpendingSnapshotService(createTripSpendingSnapshotRepository(tripClient))
    : null;
  const verifyIdentity = createSessionBoundIdentity({ sessionRepository });
  // Short-lived references exist only in process memory, not a persistent booking database.
  const references = new Map();

  // Delete expired references before admitting work or looking up a review.
  function prune(time) {
    for (const [reference, entry] of references) {
      if (entry.expiresAt <= time) references.delete(reference);
    }
  }

  // Enforce global and per-session capacity to bound the in-memory reference store.
  function assertCapacity(identity, incoming) {
    let owned = 0;
    for (const entry of references.values()) {
      if (sameIdentity(entry.identity, identity)) owned += 1;
    }
    const globalLimitReached = references.size + incoming > MAX_REFERENCES;
    if (globalLimitReached || owned + incoming > MAX_SESSION_REFERENCES) {
      throw new ServiceUnavailableError();
    }
  }

  // Prevent caching of session-bound search and review responses.
  async function noStore(_request, reply) {
    reply.header('Cache-Control', 'private, no-store');
  }

  // Verify session identity and enforce the injected search admission policy.
  async function authorize(request) {
    const identity = await verifyIdentity(request);
    if ((await admitSearch(request)) !== true) throw new AuthenticationError();
    return identity;
  }

  // Revalidate the session after asynchronous work before returning or saving a result.
  async function recheck(request, identity) {
    const current = await verifyIdentity(request);
    if (!sameIdentity(current, identity)) throw new AuthenticationError();
  }

  // Search produces bounded, non-bookable views and unpredictable server-owned references.
  app.post('/search', {
    onRequest: [noStore],
    schema: { body: flightSearchSchema },
    config: { rateLimit: RATE_LIMIT },
    async handler(request, reply) {
      const identity = await authorize(request);
      prune(now());
      assertCapacity(identity, MAX_RESULTS);
      const result = await provider.search(request.body);
      assertSandbox(result);
      if (!Array.isArray(result.offers) || result.offers.length > 100) {
        throw new ProviderResponseError('Unexpected flight sandbox offers.');
      }

      await recheck(request, identity);
      const time = now();
      prune(time);
      // Restrict each public reference to both the supplier expiry and the local lifetime.
      const candidates = result.offers.slice(0, MAX_RESULTS).map((offer) => {
        const view = publicOffer(offer);
        const expiresAt = Math.min(Date.parse(offer.expiresAt), time + TTL_MS);
        if (!Number.isFinite(expiresAt) || expiresAt <= time) {
          throw new ProviderResponseError('Unexpected flight offer expiry.');
        }
        return { offer, view, expiresAt };
      });
      assertCapacity(identity, candidates.length);
      const comparisonGroup = randomBytes(32).toString('base64url');
      const offers = candidates.map(({ offer, view, expiresAt }) => {
        const reference = randomBytes(32).toString('base64url');
        references.set(reference, {
          kind: 'OFFER',
          comparisonGroup,
          identity,
          offer,
          expiresAt,
          party: { adults: request.body.adults, childAges: request.body.childAges },
          passengerCount: request.body.adults + request.body.childAges.length,
        });
        return { ...view, reference, referenceExpiresAt: new Date(expiresAt).toISOString() };
      });
      return reply.send({ provider: 'duffel', mode: 'TEST', bookable: false, offers });
    },
  });

  // Review consumes a search reference, refreshes the same offer and issues a new review reference.
  app.post('/review', {
    onRequest: [noStore],
    schema: {
      body: referenceSchema
        .extend({
          tripId: z
            .string()
            .regex(/^[A-Za-z0-9_-]{1,128}$/)
            .optional(),
        })
        .strict(),
    },
    config: { rateLimit: RATE_LIMIT },
    async handler(request, reply) {
      const identity = await authorize(request);
      prune(now());
      const reference = request.body.reference;
      const entry = references.get(reference);
      if (!entry || entry.kind !== 'OFFER' || !sameIdentity(entry.identity, identity)) {
        throw new NotFoundError();
      }

      // Consume before calling the provider, so concurrent refreshes cannot reuse it.
      references.delete(reference);
      const result = await provider.refreshOffer(entry.offer);
      assertSandbox(result);
      await recheck(request, identity);
      const time = now();
      if (entry.expiresAt <= time) throw new NotFoundError();
      const expiry = Date.parse(result.expiresAt);
      if (
        !Number.isFinite(expiry) ||
        expiry <= time ||
        result.offerId !== entry.offer.offerId ||
        result.currency !== entry.offer.currency ||
        result.priceStatus !== 'REFRESHED_TEST' ||
        result.availabilityGuaranteed !== false ||
        result.previousTotalAmount !== entry.offer.totalAmount ||
        result.priceChanged !== (Number(result.totalAmount) !== Number(entry.offer.totalAmount))
      ) {
        throw new ProviderResponseError('Unexpected flight review result.');
      }

      // Optional baggage inventory belongs to this refreshed offer, not the original search result.
      const view = publicOffer(result);
      const baggageOptions = provider.listBaggageOptions(result);
      const reviewExpiresAt = Math.min(expiry, entry.expiresAt);
      prune(time);
      assertCapacity(identity, 1);
      const reviewReference = randomBytes(32).toString('base64url');
      references.set(reviewReference, {
        kind: 'REVIEW',
        tripId: request.body.tripId,
        party: entry.party,
        identity,
        review: result,
        expiresAt: reviewExpiresAt,
      });

      return reply.send({
        ...view,
        reviewReference,
        reviewReferenceExpiresAt: new Date(reviewExpiresAt).toISOString(),
        comparisonGroup: entry.comparisonGroup,
        party: entry.party,
        passengerCount: entry.passengerCount,
        baggageOptions,
        priceStatus: 'REFRESHED_TEST',
        previousTotalAmount: result.previousTotalAmount,
        priceChanged: result.priceChanged,
        availabilityGuaranteed: false,
      });
    },
  });

  // Register draft itinerary operations only when the isolated itinerary dependency is supplied.
  if (itinerary) {
    const id = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
    const change = { tripId: id, itemId: id, version: z.iso.datetime() };
    const body = z.discriminatedUnion('action', [
      z.object({ action: z.literal('list'), tripId: id }).strict(),
      z
        .object({
          action: z.literal('note'),
          ...change,
          note: z
            .string()
            .trim()
            .max(250)
            .regex(/^[^\p{C}\p{Zl}\p{Zp}]*$/u),
        })
        .strict(),
      z.object({ action: z.literal('remove'), ...change }).strict(),
    ]);
    app.post('/itinerary/drafts', {
      onRequest: [noStore],
      config: { rateLimit: RATE_LIMIT },
      bodyLimit: 2048,
      schema: { body },
      async handler(request, reply) {
        const identity = await authorize(request);
        const result = await itinerary.manage(identity, request.body, () =>
          recheck(request, identity),
        );
        return reply.send(result);
      },
    });
    app.post('/itinerary', {
      onRequest: [noStore],
      config: { rateLimit: RATE_LIMIT },
      schema: {
        body: referenceSchema
          .extend({ stayReference: referenceSchema.shape.reference.optional() })
          .strict(),
      },
      async handler(request, reply) {
        const identity = await authorize(request);
        const saved = await itinerary.save(identity, request.body, () =>
          recheck(request, identity),
        );
        return reply.send(saved);
      },
    });
  }
  // Validate the passenger draft against a fresh review; return aggregate evidence only.
  app.post('/passengers/validate', {
    onRequest: [noStore],
    bodyLimit: 8192,
    config: { rateLimit: RATE_LIMIT },
    async handler(request, reply) {
      const identity = await authorize(request);
      const parsed = passengerRequestSchema.safeParse(request.body);
      if (!parsed.success) throw new ValidationError('Invalid passenger draft.');

      const { reference, passengers, baggageSelections } = parsed.data;
      prune(now());
      const entry = references.get(reference);
      if (!entry || entry.kind !== 'REVIEW' || !sameIdentity(entry.identity, identity)) {
        throw new NotFoundError();
      }

      // Consume before validation. A semantic failure requires a new review.
      // No passenger data is added to the reference store or sent upstream.
      references.delete(reference);
      const result = provider.validatePassengers(entry.review, { passengers });
      const adults = passengers.filter((passenger) => passenger.type === 'adult').length;
      const children = passengers.length - adults;
      if (
        result?.mode !== 'TEST' ||
        result.bookable !== false ||
        result.validationStatus !== 'DRAFT_VALIDATED' ||
        result.adults !== adults ||
        result.children !== children ||
        result.passengerCount !== passengers.length
      ) {
        throw new ProviderResponseError('Unexpected passenger validation result.');
      }

      // Preview optional charges only when the caller supplied a selection for this review.
      const baggagePreview =
        baggageSelections === undefined
          ? null
          : provider.previewBaggageOptions(entry.review, baggageSelections, { passengers });

      // Resolve saved-trip or session budget context on the server before previewing spending.
      let budgetPreview = null;
      if (baggagePreview && entry.tripId) {
        if (!readTrip) throw new NotFoundError();
        const snapshot = await readTrip({ userId: identity.userId, tripId: entry.tripId });
        budgetPreview = previewSavedTripFlight(snapshot, baggagePreview);
      } else if (baggagePreview && typeof resolveBudget === 'function') {
        const context = await resolveBudget({
          userId: identity.userId,
          sessionId: identity.sessionId,
          reviewReference: reference,
        });
        budgetPreview = previewFlightBudget(context, identity, reference, baggagePreview);
      }
      // Do not return a result if the session changed or the reference expired during budget work.
      await recheck(request, identity);
      if (entry.expiresAt <= now()) throw new NotFoundError();
      return reply.send({
        mode: 'TEST',
        bookable: false,
        validationStatus: 'DRAFT_VALIDATED',
        itineraryReference: itinerary?.flight(identity, entry, baggagePreview),
        adults,
        children,
        passengerCount: passengers.length,
        ...(budgetPreview ? { budgetPreview } : {}),
        ...(baggagePreview ? { baggagePreview } : {}),
      });
    },
  });
}
