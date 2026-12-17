import { AuthenticationError, ProviderResponseError } from '../../errors/app-error.js';
import { flightSearchSchema } from './flights.schema.js';

// Limit repeated search requests to protect the provider and server capacity.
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
  // Require explicit test-only registration before exposing the sandbox route.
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

  // Authenticate before searching and prevent caching of customer-specific results.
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
      // Apply the injected admission policy before making an outbound supplier request.
      if ((await admitSearch(request)) !== true) throw new AuthenticationError();
      // Validate the returned provider, mode and result count before exposing any offers.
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
      // Project only the fields supported by this isolated search contract.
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
