import { ProviderResponseError, ValidationError } from '../../errors/app-error.js';
import { createProviderHttpClient } from '../http/provider-http-client.js';
import { normalizeSandboxStay } from './duffel-stays-normalizer.js';
import { staysSearchSchema } from './duffel-stays-schema.js';

const ENDPOINT = 'https://api.duffel.com/stays/search';
const DAY_MS = 86_400_000;

/**
 * Test-only adapter, deliberately not registered by the application.
 * @param {{token: string, fetchImpl?: typeof fetch, now?: () => number}} options
 */
export function createDuffelStaysSandboxProvider({
  token,
  fetchImpl = globalThis.fetch,
  now = Date.now,
}) {
  if (
    process.env.NODE_ENV !== 'test' ||
    typeof token !== 'string' ||
    !token.startsWith('duffel_test_') ||
    token.length > 512 ||
    /\s/.test(token) ||
    token.length <= 'duffel_test_'.length
  ) {
    throw new TypeError('An isolated Duffel sandbox credential is required.');
  }

  const client = createProviderHttpClient({
    provider: 'duffel-stays-sandbox',
    fetchImpl: (url, options) => fetchImpl(url, { ...options, redirect: 'error' }),
    timeoutMs: 20_000,
    totalTimeoutMs: 25_000,
    retryMax: 0,
    maxConcurrent: 2,
    maxQueued: 4,
  });

  return Object.freeze({
    async search(input) {
      const parsed = staysSearchSchema.safeParse(input);
      if (!parsed.success) throw new ValidationError('Invalid accommodation search.');
      const query = parsed.data;
      const today = Date.parse(new Date(now()).toISOString().slice(0, 10));
      const checkIn = Date.parse(query.checkIn);
      const checkOut = Date.parse(query.checkOut);
      if (checkIn < today || checkIn - today > 330 * DAY_MS || checkOut - checkIn > 99 * DAY_MS) {
        throw new ValidationError('Accommodation dates are outside the supported range.');
      }
      const guests = [
        ...Array.from({ length: query.adults }, () => ({ type: 'adult' })),
        ...query.childAges.map((age) => ({ type: 'child', age })),
      ];
      const response = await client.requestJson(ENDPOINT, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Duffel-Version': 'v2' },
        body: {
          data: {
            location: {
              radius: query.radiusKm,
              geographic_coordinates: {
                latitude: query.latitude,
                longitude: query.longitude,
              },
            },
            check_in_date: query.checkIn,
            check_out_date: query.checkOut,
            guests,
            rooms: query.rooms,
          },
        },
        retry: false,
      });
      if (!Array.isArray(response?.data?.results) || response.data.live_mode === true) {
        throw new ProviderResponseError('Unexpected accommodation sandbox response.');
      }
      const seen = new Set();
      const results = [];
      for (const item of response.data.results.slice(0, 100)) {
        const stay = normalizeSandboxStay(item, query, now());
        if (!stay || seen.has(stay.searchResultId)) continue;
        seen.add(stay.searchResultId);
        results.push(stay);
      }
      return { provider: 'duffel', mode: 'TEST', bookable: false, results };
    },
  });
}
