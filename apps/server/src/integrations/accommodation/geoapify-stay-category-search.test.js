import { describe, expect, it, vi } from 'vitest';

import { PLACE_CATEGORY_GROUPS } from '../places/place-categories.js';
import { createGeoapifyAccommodationProvider } from './geoapify-accommodation-provider.js';

const query = { latitude: 59.33, longitude: 18.06, radiusMeters: 10000, limit: 24 };
const cases = [
  ['HOTEL', 'hotels', 'accommodation.hotel'],
  ['GUEST_HOUSE', 'guestHouses', 'accommodation.guest_house'],
  ['HOSTEL', 'hostels', 'accommodation.hostel'],
  ['SHORT_TERM_RENTAL', 'apartments', 'accommodation.apartment'],
  ['COTTAGE', 'cottages', 'accommodation.chalet'],
];
const places = cases.map(([type, , category]) => ({
  externalId: type,
  name: type,
  categories: [category],
}));

describe('Exact accommodation directory categories', () => {
  it.each(cases)('queries %s using %s and filters unrelated results', async (type, group, category) => {
    const searchNearby = vi.fn().mockResolvedValue({ results: places });
    const provider = createGeoapifyAccommodationProvider({ placesProvider: { searchNearby } });

    const response = await provider.searchNearby({ ...query, types: [type] });

    expect(PLACE_CATEGORY_GROUPS[group]).toEqual([category]);
    expect(searchNearby).toHaveBeenCalledTimes(1);
    expect(searchNearby).toHaveBeenCalledWith({
      ...query,
      categoryGroup: group,
      language: 'en',
    });
    expect(response.results.map((place) => place.accommodationType)).toEqual([type]);
    expect(response.inventoryDataAvailable).toBe(false);
  });

  it('uses the general directory only when no type is requested', async () => {
    const searchNearby = vi.fn().mockResolvedValue({ results: places });
    const provider = createGeoapifyAccommodationProvider({ placesProvider: { searchNearby } });
    const response = await provider.searchNearby(query);
    expect(searchNearby).toHaveBeenCalledWith(
      expect.objectContaining({ categoryGroup: 'accommodation' }),
    );
    expect(response.results).toHaveLength(5);
  });

  it('does not silently substitute general lodging for an unsupported request', async () => {
    const searchNearby = vi.fn();
    const provider = createGeoapifyAccommodationProvider({ placesProvider: { searchNearby } });
    const response = await provider.searchNearby({ ...query, types: ['RESORT'] });
    expect(searchNearby).not.toHaveBeenCalled();
    expect(response.results).toEqual([]);
    expect(response.unsupportedTypes).toEqual(['RESORT']);
  });

  it('deduplicates requested groups and reports unsupported types separately', async () => {
    const searchNearby = vi.fn().mockResolvedValue({ results: places });
    const provider = createGeoapifyAccommodationProvider({ placesProvider: { searchNearby } });
    const response = await provider.searchNearby({
      ...query,
      types: ['HOTEL', 'HOTEL', 'COTTAGE', 'RESORT'],
    });
    expect(searchNearby).toHaveBeenCalledTimes(2);
    expect(response.results.map((place) => place.accommodationType)).toEqual(['HOTEL', 'COTTAGE']);
    expect(response.unsupportedTypes).toEqual(['RESORT']);
  });
});
