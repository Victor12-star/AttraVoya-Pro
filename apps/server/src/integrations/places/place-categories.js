import { PLACE_CATEGORY_GROUPS as GROUPS } from '@attravoya/constants';

/** Verified Geoapify category IDs behind provider-neutral AttraVoya aliases. */
export const PLACE_CATEGORY_GROUPS = Object.freeze({
  [GROUPS.RESTAURANTS]: ['catering.restaurant'],
  [GROUPS.BARS]: ['catering.bar', 'catering.pub'],
  [GROUPS.NIGHTCLUBS]: ['adult.nightclub'],
  [GROUPS.CAFES]: ['catering.cafe'],
  [GROUPS.ATTRACTIONS]: ['tourism'],
  [GROUPS.MUSEUMS]: ['entertainment.museum'],
  [GROUPS.BEACHES]: ['beach'],
  [GROUPS.ACCOMMODATION]: ['accommodation'],
  [GROUPS.HOTELS]: ['accommodation.hotel'],
  [GROUPS.HOSTELS]: ['accommodation.hostel'],
  [GROUPS.GUEST_HOUSES]: ['accommodation.guest_house'],
  [GROUPS.APARTMENTS]: ['accommodation.apartment'],
  // Search mapped holiday chalets directly, not general lodging or residential buildings.
  [GROUPS.COTTAGES]: ['accommodation.chalet'],
  [GROUPS.HOSPITALS]: ['healthcare.hospital'],
  [GROUPS.PHARMACIES]: ['healthcare.pharmacy'],
  [GROUPS.POLICE]: ['service.police'],
  [GROUPS.SHOPPING]: ['commercial.shopping_mall'],
  [GROUPS.SUPERMARKETS]: ['commercial.supermarket'],
  [GROUPS.PLAYGROUNDS]: ['leisure.playground'],
  [GROUPS.PARKS]: ['leisure.park'],
  // Use documented provider categories rather than guessing activities from venue names.
  [GROUPS.NATURE]: ['leisure.park', 'national_park', 'natural.protected_area'],
  [GROUPS.ZOOS_AQUARIUMS]: ['entertainment.zoo', 'entertainment.aquarium'],
  [GROUPS.SIGHTSEEING]: ['tourism.sights', 'tourism.attraction'],
  [GROUPS.OUTDOOR]: ['leisure.picnic.picnic_site', 'leisure.picnic.bbq'],
  [GROUPS.ATMS]: ['service.financial.atm'],
  [GROUPS.PARKING]: ['parking'],
  [GROUPS.AIRPORTS]: ['airport'],
  [GROUPS.EMBASSIES]: ['office.government.embassy'],
});

export const PLACE_CATEGORY_GROUP_NAMES = Object.freeze(Object.keys(PLACE_CATEGORY_GROUPS));
