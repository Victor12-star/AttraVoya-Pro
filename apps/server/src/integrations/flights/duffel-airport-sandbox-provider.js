import { z } from 'zod';

import { ProviderResponseError, ValidationError } from '../../errors/app-error.js';
import { createProviderHttpClient } from '../http/provider-http-client.js';

const ENDPOINT = 'https://api.duffel.com/places/suggestions';
const searchSchema = z
  .object({
    query: z.string().trim().min(2).max(100),
    limit: z.number().int().min(1).max(20).default(8),
  })
  .strict();

function normalizeAirport(place) {
  if (
    place?.type !== 'airport' ||
    typeof place.id !== 'string' ||
    !/^arp_[A-Za-z0-9_]{1,100}$/.test(place.id) ||
    typeof place.iata_code !== 'string' ||
    !/^[A-Z]{3}$/.test(place.iata_code) ||
    typeof place.iata_country_code !== 'string' ||
    !/^[A-Z]{2}$/.test(place.iata_country_code) ||
    typeof place.name !== 'string' ||
    !place.name.trim() ||
    place.name.length > 200
  ) {
    return null;
  }

  return {
    id: place.id,
    type: 'AIRPORT',
    code: place.iata_code,
    name: place.name.trim(),
    city: typeof place.city_name === 'string' ? place.city_name.slice(0, 200) : null,
    countryCode: place.iata_country_code,
  };
}

/**
 * Inactive airport lookup adapter. City codes are intentionally not offered as
 * airport codes until flight itinerary matching supports metropolitan areas.
 * @param {{token: string, fetchImpl?: typeof fetch}} options
 */
export function createDuffelAirportSandboxProvider({ token, fetchImpl = globalThis.fetch }) {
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
    provider: 'duffel-airport-sandbox',
    fetchImpl: (url, options) => fetchImpl(url, { ...options, redirect: 'error' }),
    timeoutMs: 5000,
    totalTimeoutMs: 7000,
    retryMax: 0,
    maxConcurrent: 2,
    maxQueued: 4,
  });

  return Object.freeze({
    async search(input) {
      const parsed = searchSchema.safeParse(input);
      if (!parsed.success) throw new ValidationError('Invalid airport search.');
      const { query, limit } = parsed.data;
      const url = new URL(ENDPOINT);
      url.searchParams.set('query', query);
      const response = await client.requestJson(url.toString(), {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}`, 'Duffel-Version': 'v2' },
        retry: false,
      });
      if (!Array.isArray(response?.data)) {
        throw new ProviderResponseError('Unexpected airport search response.');
      }

      const airports = [];
      const seen = new Set();
      for (const place of response.data.slice(0, 100)) {
        const airport = normalizeAirport(place);
        if (!airport || seen.has(airport.code)) continue;
        seen.add(airport.code);
        airports.push(airport);
        if (airports.length >= limit) break;
      }
      return { provider: 'duffel', mode: 'TEST', airports };
    },
  });
}
