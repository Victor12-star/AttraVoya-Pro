import { describe, expect, it, vi } from 'vitest';

import { createDuffelAirportSandboxProvider } from './duffel-airport-sandbox-provider.js';

function airport() {
  return {
    type: 'airport',
    id: 'arp_lhr_gb',
    iata_code: 'LHR',
    iata_country_code: 'GB',
    name: 'Heathrow',
    city_name: 'London',
  };
}

/** @param {unknown} [data] */
function fixture(data = [airport()]) {
  const fetchImpl = vi.fn(async () => Response.json({ data }));
  const provider = createDuffelAirportSandboxProvider({
    token: 'duffel_test_fixture',
    fetchImpl,
  });
  return { provider, fetchImpl };
}

describe('isolated airport autocomplete', () => {
  it('refuses non-test credentials', () => {
    expect(() => createDuffelAirportSandboxProvider({ token: 'live-token' })).toThrow(
      'sandbox credential',
    );
  });

  it('queries the fixed provider endpoint and normalizes airport identity', async () => {
    const f = fixture();
    expect(await f.provider.search({ query: ' Heathrow ' })).toEqual({
      provider: 'duffel',
      mode: 'TEST',
      airports: [
        {
          id: 'arp_lhr_gb',
          type: 'AIRPORT',
          code: 'LHR',
          name: 'Heathrow',
          city: 'London',
          countryCode: 'GB',
        },
      ],
    });
    expect(f.fetchImpl).toHaveBeenCalledWith(
      'https://api.duffel.com/places/suggestions?query=Heathrow',
      expect.objectContaining({ method: 'GET', redirect: 'error' }),
    );
  });

  it('filters cities, malformed airports and duplicates and caps results', async () => {
    const f = fixture([
      { ...airport(), type: 'city', iata_code: 'LON' },
      { ...airport(), iata_code: 'INVALID' },
      { ...airport(), id: 'arp_invalid/path' },
      airport(),
      airport(),
      { ...airport(), id: 'arp_lgw_gb', iata_code: 'LGW', name: 'Gatwick' },
      { ...airport(), id: 'arp_stn_gb', iata_code: 'STN', name: 'Stansted' },
    ]);
    const result = await f.provider.search({ query: 'London', limit: 2 });
    expect(result.airports.map((place) => place.code)).toEqual(['LHR', 'LGW']);
  });

  it('rejects invalid input without calling the provider', async () => {
    const f = fixture();
    for (const input of [
      { query: 'a' },
      { query: 'x'.repeat(101) },
      { query: 'London', limit: 21 },
      { query: 'London', url: 'https://untrusted.example' },
    ]) {
      await expect(f.provider.search(input)).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
      });
    }
    expect(f.fetchImpl).not.toHaveBeenCalled();
  });

  it('does not confuse malformed responses with empty search results', async () => {
    const invalid = fixture({ unexpected: true });
    await expect(invalid.provider.search({ query: 'London' })).rejects.toMatchObject({
      code: 'PROVIDER_RESPONSE_ERROR',
    });
    const empty = fixture([]);
    expect(await empty.provider.search({ query: 'London' })).toEqual({
      provider: 'duffel',
      mode: 'TEST',
      airports: [],
    });
  });
});
