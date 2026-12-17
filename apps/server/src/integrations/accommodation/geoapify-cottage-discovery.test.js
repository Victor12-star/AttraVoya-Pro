import { describe, expect, it, vi } from 'vitest';

import { createGeoapifyAccommodationProvider } from './geoapify-accommodation-provider.js';

describe('Geoapify cottage discovery', () => {
  const hotel = {
    externalId: 'hotel-one',
    name: 'Example Hotel',
    categories: ['accommodation.hotel'],
  };
  const cottage = {
    externalId: 'cottage-one',
    name: 'Example Chalet',
    categories: ['accommodation.chalet'],
  };
  const query = { latitude: 59.33, longitude: 18.06 };

  it('only returns classified cottages when the provider also returns hotels', async () => {
    const searchNearby = vi.fn().mockResolvedValue({ results: [hotel, cottage] });
    const provider = createGeoapifyAccommodationProvider({ placesProvider: { searchNearby } });
    const response = await provider.searchNearby({ ...query, types: ['COTTAGE'] });
    expect(searchNearby).toHaveBeenCalledWith(
      expect.objectContaining({ categoryGroup: 'cottages' }),
    );
    expect(response.results.map((place) => place.externalId)).toEqual(['cottage-one']);
    expect(response.results[0].accommodationType).toBe('COTTAGE');
    expect(response.inventoryDataAvailable).toBe(false);
  });

  it('preserves general discovery and does not invent a chalet when none is reported', async () => {
    const searchNearby = vi.fn().mockResolvedValue({ results: [hotel] });
    const provider = createGeoapifyAccommodationProvider({ placesProvider: { searchNearby } });
    const filtered = await provider.searchNearby({ ...query, types: ['COTTAGE'] });
    expect(filtered.results).toEqual([]);
    const unfiltered = await provider.searchNearby(query);
    expect(unfiltered.results[0].accommodationType).toBe('HOTEL');
  });
});
