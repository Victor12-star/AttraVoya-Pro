import { randomBytes } from 'node:crypto';
import { z } from 'zod';

import {
  AuthenticationError,
  NotFoundError,
  ProviderResponseError,
  ServiceUnavailableError,
} from '../../errors/app-error.js';
import { createSessionBoundIdentity } from '../../hooks/session-bound-identity.js';
import { staysSearchSchema } from '../../integrations/accommodation/duffel-stays-schema.js';

const RATE_LIMIT = Object.freeze({ max: 10, timeWindow: '1 minute' });
const referenceSchema = z.object({ reference: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).strict();
const MAX_REFERENCES = 1000;
const MAX_RESULTS = 20;
const TTL_MS = 5 * 60_000;

function assertSandbox(result) {
  if (result?.provider !== 'duffel' || result.mode !== 'TEST' || result.bookable !== false) {
    throw new ProviderResponseError('Unexpected accommodation sandbox result.');
  }
}

function publicStay(stay) {
  assertSandbox(stay);
  return {
    provider: 'duffel',
    mode: 'TEST',
    bookable: false,
    priceStatus: stay.priceStatus,
    name: stay.name,
    totalAmount: stay.totalAmount,
    currency: stay.currency,
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    rooms: stay.rooms,
    expiresAt: stay.expiresAt,
    propertyPhotos: stay.propertyPhotos,
    roomsVerified: false,
  };
}

/**
 * Test-only, process-local HTTP bridge. No public registration, durable
 * storage, payment or booking. References cannot be shared across sessions.
 */
export async function isolatedStaySearchRoutes(
  app,
  {
    provider,
    sessionRepository,
    admitSearch,
    integrationTestOnly,
    itinerary = /** @type {any} */ (undefined),
    now = Date.now,
  },
) {
  if (process.env.NODE_ENV !== 'test' || integrationTestOnly !== true) {
    throw new Error('Accommodation search requires explicit test-only registration.');
  }
  if (
    typeof provider?.search !== 'function' ||
    typeof provider?.fetchRates !== 'function' ||
    typeof provider?.createQuote !== 'function' ||
    typeof admitSearch !== 'function' ||
    typeof now !== 'function'
  ) {
    throw new TypeError('Accommodation search dependencies are required.');
  }

  const verifyIdentity = createSessionBoundIdentity({ sessionRepository });
  const references = new Map();

  function prune(time) {
    for (const [reference, entry] of references) {
      if (entry.expiresAt <= time) references.delete(reference);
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
    if (current.userId !== identity.userId || current.sessionId !== identity.sessionId) {
      throw new AuthenticationError();
    }
  }

  app.post('/search', {
    onRequest: [noStore],
    schema: { body: staysSearchSchema },
    config: { rateLimit: RATE_LIMIT },
    async handler(request, reply) {
      const identity = await authorize(request);
      prune(now());
      if (references.size >= MAX_REFERENCES) throw new ServiceUnavailableError();
      const result = await provider.search(request.body);
      await recheck(request, identity);
      assertSandbox(result);
      if (!Array.isArray(result.results) || result.results.length > 100) {
        throw new ProviderResponseError('Unexpected accommodation search result.');
      }

      const time = now();
      prune(time);
      const candidates = result.results.slice(0, MAX_RESULTS).map((stay) => {
        const view = publicStay(stay);
        const expiresAt = Math.min(Date.parse(stay.expiresAt), time + TTL_MS);
        if (!Number.isFinite(expiresAt) || expiresAt <= time) {
          throw new ProviderResponseError('Unexpected accommodation search expiry.');
        }
        return { stay, view, expiresAt };
      });
      if (references.size + candidates.length > MAX_REFERENCES) {
        throw new ServiceUnavailableError();
      }

      const comparisonGroup = randomBytes(32).toString('base64url');
      const results = candidates.map(({ stay, view, expiresAt }) => {
        const reference = randomBytes(32).toString('base64url');
        references.set(reference, {
          kind: 'SEARCH',
          party: { adults: request.body.adults, childAges: request.body.childAges },
          comparisonGroup,
          identity,
          stay,
          expiresAt,
        });
        return { ...view, reference, referenceExpiresAt: new Date(expiresAt).toISOString() };
      });
      return reply.send({ provider: 'duffel', mode: 'TEST', bookable: false, results });
    },
  });

  app.post('/rates', {
    onRequest: [noStore],
    schema: { body: referenceSchema },
    config: { rateLimit: RATE_LIMIT },
    async handler(request, reply) {
      const identity = await authorize(request);
      prune(now());
      const entry = references.get(request.body.reference);
      if (
        !entry ||
        entry.kind !== 'SEARCH' ||
        entry.identity.userId !== identity.userId ||
        entry.identity.sessionId !== identity.sessionId
      ) {
        throw new NotFoundError();
      }

      const result = await provider.fetchRates(entry.stay);
      await recheck(request, identity);
      const view = publicStay(result);
      if (
        result.searchResultId !== entry.stay.searchResultId ||
        result.accommodationId !== entry.stay.accommodationId ||
        !Array.isArray(result.roomOptions) ||
        result.roomOptions.length > 50
      ) {
        throw new ProviderResponseError('Unexpected accommodation room result.');
      }
      const time = now();
      prune(time);
      if (entry.expiresAt <= time) throw new NotFoundError();

      // Prepare every rate reference before publishing any to avoid partial writes.
      const candidates = result.roomOptions.slice(0, 20).map((room) => ({
        name: room.name,
        roomPhotos: room.roomPhotos,
        rates: room.rates.slice(0, 5).map((rate) => {
          const expiresAt = Math.min(Date.parse(rate.expiresAt), entry.expiresAt);
          if (!Number.isFinite(expiresAt) || expiresAt <= time || rate.bookable !== false) {
            throw new ProviderResponseError('Unexpected accommodation rate expiry.');
          }
          return { rate, expiresAt };
        }),
      }));
      const count = candidates.reduce((sum, room) => sum + room.rates.length, 0);
      if (references.size + count > MAX_REFERENCES) throw new ServiceUnavailableError();

      const roomOptions = candidates.map((room) => ({
        name: room.name,
        roomPhotos: room.roomPhotos,
        rates: room.rates.map(({ rate, expiresAt }) => {
          const reference = randomBytes(32).toString('base64url');
          references.set(reference, {
            kind: 'RATE',
            party: entry.party,
            comparisonGroup: entry.comparisonGroup,
            propertyName: view.name,
            roomName: room.name,
            identity,
            rate,
            expiresAt,
          });
          return {
            totalAmount: rate.totalAmount,
            currency: rate.currency,
            expiresAt: rate.expiresAt,
            priceStatus: 'RATE_ONLY',
            bookable: false,
            reference,
            referenceExpiresAt: new Date(expiresAt).toISOString(),
          };
        }),
      }));
      return reply.send({ ...view, roomOptions });
    },
  });

  app.post('/quote', {
    onRequest: [noStore],
    schema: { body: referenceSchema },
    config: { rateLimit: RATE_LIMIT },
    async handler(request, reply) {
      const identity = await authorize(request);
      prune(now());
      const reference = request.body.reference;
      const entry = references.get(reference);
      if (
        !entry ||
        entry.kind !== 'RATE' ||
        entry.identity.userId !== identity.userId ||
        entry.identity.sessionId !== identity.sessionId
      ) {
        throw new NotFoundError();
      }

      // Consume before the upstream call. Concurrent requests cannot reuse it.
      // An unsuccessful or ambiguous request requires fresh room-rate selection.
      references.delete(reference);
      const quote = await provider.createQuote(entry.rate);
      await recheck(request, identity);
      assertSandbox(quote);
      if (entry.expiresAt <= now()) throw new NotFoundError();
      if (
        quote.priceStatus !== 'QUOTED_TEST' ||
        !Number.isFinite(Date.parse(quote.rateExpiresAt)) ||
        Date.parse(quote.rateExpiresAt) <= now() ||
        quote.rateId !== entry.rate.rateId ||
        quote.currency !== entry.rate.currency
      ) {
        throw new ProviderResponseError('Unexpected accommodation quote result.');
      }
      return reply.send({
        provider: 'duffel',
        mode: 'TEST',
        bookable: false,
        priceStatus: 'QUOTED_TEST',
        itineraryReference: itinerary?.stay(identity, entry, quote),
        comparisonGroup: entry.comparisonGroup,
        propertyName: entry.propertyName,
        roomName: entry.roomName,
        checkIn: quote.checkIn,
        checkOut: quote.checkOut,
        rooms: quote.rooms,
        totalAmount: quote.totalAmount,
        currency: quote.currency,
        priceChanged: quote.priceChanged,
        rateExpiresAt: new Date(
          Math.min(entry.expiresAt, Date.parse(quote.rateExpiresAt)),
        ).toISOString(),
        taxes: quote.taxes,
        fees: quote.fees,
        deposit: quote.deposit,
        dueAtAccommodation: quote.dueAtAccommodation,
      });
    },
  });
}
