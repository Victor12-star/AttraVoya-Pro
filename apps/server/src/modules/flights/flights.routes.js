import { AuthenticationError, ProviderResponseError } from '../../errors/app-error.js';
import { flightSearchSchema } from './flights.schema.js';

const RATE_LIMIT = Object.freeze({ max: 10, timeWindow: '1 minute' });

/**
 * Isolated customer-facing HTTP contract for the flight sandbox adapter.
 * No application registration is permitted until live provider and
 * authentication acceptance gates have been completed.
 */
export async function isolatedFlightSearchRoutes(
  app,
  { provider, authenticate, admitSearch, integrationTestOnly },
) {
  if (process.env.NODE_ENV !== 'test' || integrationTestOnly !== true) {
    throw new Error('Flight search requires explicit test-only registration.');
  }
  if (
    typeof provider?.search !== 'function' ||
    typeof authenticate !== 'function' ||
    typeof admitSearch !== 'function'
  ) {
    throw new TypeError('Flight search dependencies are required.');
  }

  app.post('/search', {
    onRequest: [
      async (_request, reply) => {
        reply.header('Cache-Control', 'private, no-store');
      },
      authenticate,
    ],
    schema: { body: flightSearchSchema },
    config: { rateLimit: RATE_LIMIT },
    async handler(request, reply) {
      if ((await admitSearch(request)) !== true) throw new AuthenticationError();
      const result = await provider.search(request.body);
      if (
        result?.provider !== 'duffel' ||
        result.mode !== 'TEST' ||
        result.bookable !== false ||
        !Array.isArray(result.offers) ||
        result.offers.length > 100 ||
        result.offers.some(
          (offer) =>
            offer?.provider !== 'duffel' || offer.mode !== 'TEST' || offer.bookable !== false,
        )
      ) {
        throw new ProviderResponseError('Unexpected flight sandbox result.');
      }
      return reply.send({
        provider: result.provider,
        mode: 'TEST',
        bookable: false,
        offers: result.offers.map((offer) => ({
          provider: 'duffel',
          mode: 'TEST',
          bookable: false,
          offerId: offer.offerId,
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
        })),
      });
    },
  });
}
