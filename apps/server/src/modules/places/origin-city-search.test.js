import { afterEach, describe, expect, it, vi } from 'vitest';

import { searchOriginCities } from './origin-city-search.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('origin city geocoding', () => {
  it('normalizes provider city suggestions for the planner', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [
          {
            id: 123,
            name: 'Stockholm',
            admin1: 'Stockholm',
            country: 'Sweden',
            country_code: 'SE',
            latitude: 59.33,
            longitude: 18.06,
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', mockFetch);

    const results = await searchOriginCities({ query: 'sto', limit: 8, language: 'en' });

    expect(results).toEqual([
      expect.objectContaining({
        name: 'Stockholm',
        formattedAddress: 'Stockholm, Stockholm, Sweden',
        provider: 'open-meteo-geocoding',
        resultType: 'city',
      }),
    ]);
    expect(String(mockFetch.mock.calls[0][0])).toContain('name=sto');
    expect(mockFetch.mock.calls[0][1]).toHaveProperty('signal');
  });

  it('does not contact a provider for incomplete searches', async () => {
    const mockFetch = vi.fn();
    vi.stubGlobal('fetch', mockFetch);
    expect(await searchOriginCities({ query: 's' })).toEqual([]);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('returns empty results when the provider has no matches', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }));
    expect(await searchOriginCities({ query: 'zzz' })).toEqual([]);
  });

  it('rejects unavailable providers rather than inventing city results', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    await expect(searchOriginCities({ query: 'sto' })).rejects.toThrow('temporarily unavailable');
  });
  it('discards invalid coordinates, duplicates and mismatched countries and caps results', async () => {
    const city = {
      id: 123,
      name: 'Stockholm',
      country: 'Sweden',
      country_code: 'SE',
      latitude: 59.33,
      longitude: 18.06,
    };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          results: [
            { ...city, id: 1, latitude: 91 },
            { ...city, id: 2, longitude: -181 },
            { ...city, id: 3, country_code: 'NO' },
            city,
            city,
            { ...city, id: 124, name: 'Uppsala' },
            { ...city, id: 125, name: 'Malmö' },
          ],
        }),
      }),
    );
    const results = await searchOriginCities({ query: 'st', countryCode: 'SE', limit: 2 });
    expect(results.map((place) => place.externalId)).toEqual(['123', '124']);
    expect(results.every((place) => place.countryCode === 'SE')).toBe(true);
  });

  it('preserves rate-limit errors and hides provider diagnostics', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 429 }));
    await expect(searchOriginCities({ query: 'sto' })).rejects.toMatchObject({
      code: 'PROVIDER_RATE_LIMITED',
    });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('private upstream details')));
    await expect(searchOriginCities({ query: 'sto' })).rejects.toMatchObject({
      code: 'PROVIDER_UNAVAILABLE',
      message: 'Origin city lookup is temporarily unavailable.',
    });
  });

  it('rejects malformed or explicitly failed provider responses', async () => {
    for (const data of [{ results: 'invalid' }, { error: true }, null]) {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({ ok: true, json: async () => data }),
      );
      await expect(searchOriginCities({ query: 'sto' })).rejects.toMatchObject({
        code: 'PROVIDER_RESPONSE_ERROR',
      });
    }
  });
});
