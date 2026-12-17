import { describe, expect, it } from 'vitest';
import { placesNearbyQuerySchema } from '@attravoya/validation';
import { PLACE_CATEGORY_GROUPS as GROUPS } from '@attravoya/constants';

import { PLACE_CATEGORY_GROUPS } from './place-categories.js';

// Keep public category validation and provider mappings in agreement.
describe('Experience discovery category groups', () => {
  it.each([
    [GROUPS.NATURE, ['leisure.park', 'national_park', 'natural.protected_area']],
    [GROUPS.SIGHTSEEING, ['tourism.sights', 'tourism.attraction']],
    [GROUPS.ZOOS_AQUARIUMS, ['entertainment.zoo', 'entertainment.aquarium']],
    [GROUPS.OUTDOOR, ['leisure.picnic.picnic_site', 'leisure.picnic.bbq']],
  ])('accepts and maps %s without broadening the existing categories', (group, categories) => {
    const query = placesNearbyQuerySchema.safeParse({
      categoryGroup: group,
      latitude: 59.3293,
      longitude: 18.0686,
      radiusMeters: 10000,
      limit: 24,
      language: 'en',
    });
    expect(query.success).toBe(true);
    expect(PLACE_CATEGORY_GROUPS[group]).toEqual(categories);
  });

  it('keeps bars separate from nightclubs', () => {
    expect(PLACE_CATEGORY_GROUPS[GROUPS.BARS]).toEqual(['catering.bar', 'catering.pub']);
  });
});
