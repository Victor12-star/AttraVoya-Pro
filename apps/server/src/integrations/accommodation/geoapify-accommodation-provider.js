import { ACCOMMODATION_TYPES, PLACE_CATEGORY_GROUPS as GROUPS } from '@attravoya/constants';
import { normalizeAccommodationPlace } from './accommodation-normalizer.js';

const SUPPORTED_TYPE_GROUPS = Object.freeze({
  [ACCOMMODATION_TYPES.HOTEL]: GROUPS.HOTELS,
  [ACCOMMODATION_TYPES.GUEST_HOUSE]: GROUPS.GUEST_HOUSES,
  [ACCOMMODATION_TYPES.HOSTEL]: GROUPS.HOSTELS,
  [ACCOMMODATION_TYPES.SHORT_TERM_RENTAL]: GROUPS.APARTMENTS,
  [ACCOMMODATION_TYPES.COTTAGE]: GROUPS.COTTAGES,
});

export function createGeoapifyAccommodationProvider({ placesProvider }) {
  return {
    name: 'geoapify',
    supportedTypes: Object.freeze(Object.keys(SUPPORTED_TYPE_GROUPS)),

    async searchNearby({
      latitude,
      longitude,
      radiusMeters = 5000,
      limit = 20,
      language = 'en',
      types = /** @type {string[]} */ ([]),
    }) {
      const requestedTypes = [...new Set(types)];
      const supportedRequestedTypes = requestedTypes.filter((type) =>
        Object.hasOwn(SUPPORTED_TYPE_GROUPS, type),
      );
      const unsupportedTypes = requestedTypes.filter(
        (type) => !Object.hasOwn(SUPPORTED_TYPE_GROUPS, type),
      );

      // Geoapify accepts multiple categories, but the public places adapter uses
      // stable groups. Query each exact requested group and deduplicate by place
      // ID so we do not mislabel unsupported lodging types such as B&B or resort.
      // Only an unfiltered request may search the broad accommodation category.
      const groups = requestedTypes.length
        ? [...new Set(supportedRequestedTypes.map((type) => SUPPORTED_TYPE_GROUPS[type]))]
        : [GROUPS.ACCOMMODATION];

      const results = [];
      for (const categoryGroup of groups) {
        const response = await placesProvider.searchNearby({
          categoryGroup,
          latitude,
          longitude,
          radiusMeters,
          limit,
          language,
        });
        const normalized = response.results.map(normalizeAccommodationPlace);
        // Enforce the requested classification even if a provider returns mixed results.
        const groupTypes = supportedRequestedTypes.filter(
          (type) => SUPPORTED_TYPE_GROUPS[type] === categoryGroup,
        );
        const matching = requestedTypes.length
          ? normalized.filter((place) => groupTypes.includes(place.accommodationType))
          : normalized;
        results.push(...matching);
      }

      const deduplicated = [
        ...new Map(
          results.map((place) => [
            place.externalId ?? `${place.latitude}:${place.longitude}:${place.name}`,
            place,
          ]),
        ).values(),
      ].slice(0, limit);

      return {
        provider: 'geoapify',
        fetchedAt: new Date().toISOString(),
        results: deduplicated,
        unsupportedTypes,
        inventoryDataAvailable: false,
        photoDataAvailable: false,
        message:
          'Location data only. Live room prices, availability and property photos are not connected yet.',
      };
    },
  };
}
