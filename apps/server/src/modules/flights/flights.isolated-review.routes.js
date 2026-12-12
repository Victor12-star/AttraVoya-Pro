import { randomBytes } from 'node:crypto';
import { z } from 'zod';

import {
  AuthenticationError,
  NotFoundError,
  ProviderResponseError,
  ServiceUnavailableError,
} from '../../errors/app-error.js';
import { createSessionBoundIdentity } from '../../hooks/session-bound-identity.js';

import { flightSearchSchema } from './flights.schema.js';

const RATE_LIMIT = Object.freeze({ max: 10, timeWindow: '1 minute' });
const referenceSchema = z.object({ reference: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).strict();
const MAX_REFERENCES = 1000;
const MAX_SESSION_REFERENCES = 40;
const MAX_RESULTS = 20;
const TTL_MS = 5 * 60_000;

function assertSandbox(value) {
  if (value?.provider !== 'duffel' || value.mode !== 'TEST' || value.bookable !== false) {
    throw new ProviderResponseError('Unexpected flight sandbox result.');
  }
}

function sameIdentity(a, b) {
  return a.userId === b.userId && a.sessionId === b.sessionId;
}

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

/** Test-only, process-local bridge. No booking, payment or passenger data collection. */
export async function isolatedFlightReviewRoutes(
  app,
  { provider, sessionRepository, admitSearch, integrationTestOnly, now = Date.now },
) {
  if (process.env.NODE_ENV !== 'test' || integrationTestOnly !== true) {
    throw new Error('Flight review requires explicit test-only registration.');
  }
  if (
    typeof provider?.search !== 'function' ||
    typeof provider?.refreshOffer !== 'function' ||
    typeof admitSearch !== 'function' ||
    typeof now !== 'function'
  ) {
    throw new TypeError('Flight review dependencies are required.');
  }

  const verifyIdentity = createSessionBoundIdentity({ sessionRepository });
  const references = new Map();

  function prune(time) {
    for (const [reference, entry] of references) {
      if (entry.expiresAt <= time) references.delete(reference);
    }
  }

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

  async function noStore(_request, reply) {
    reply.header('Cache-Control', 'private, no-store');
  }

  async function authorize(request) {
    const identity = await verifyIdentity(request);
    if ((await admitSearch(request)) !== true) throw new AuthenticationError();
    return identity;
  }

  async function recheck(request, identity) {
    const current = await verifyIdentity(request);
    if (!sameIdentity(current, identity)) throw new AuthenticationError();
  }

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
      const candidates = result.offers.slice(0, MAX_RESULTS).map((offer) => {
        const view = publicOffer(offer);
        const expiresAt = Math.min(Date.parse(offer.expiresAt), time + TTL_MS);
        if (!Number.isFinite(expiresAt) || expiresAt <= time) {
          throw new ProviderResponseError('Unexpected flight offer expiry.');
        }
        return { offer, view, expiresAt };
      });
      assertCapacity(identity, candidates.length);
      const offers = candidates.map(({ offer, view, expiresAt }) => {
        const reference = randomBytes(32).toString('base64url');
        references.set(reference, { identity, offer, expiresAt });
        return { ...view, reference, referenceExpiresAt: new Date(expiresAt).toISOString() };
      });
      return reply.send({ provider: 'duffel', mode: 'TEST', bookable: false, offers });
    },
  });

  app.post('/review', {
    onRequest: [noStore],
    schema: { body: referenceSchema },
    config: { rateLimit: RATE_LIMIT },
    async handler(request, reply) {
      const identity = await authorize(request);
      prune(now());
      const reference = request.body.reference;
      const entry = references.get(reference);
      if (!entry || !sameIdentity(entry.identity, identity)) throw new NotFoundError();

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

      return reply.send({
        ...publicOffer(result),
        priceStatus: 'REFRESHED_TEST',
        previousTotalAmount: result.previousTotalAmount,
        priceChanged: result.priceChanged,
        availabilityGuaranteed: false,
      });
    },
  });
}
