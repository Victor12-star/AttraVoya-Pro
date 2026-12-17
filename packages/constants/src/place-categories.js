/**
 * Public place-search groups understood by AttraVoya Pro clients.
 * Provider adapters map these stable aliases to provider-specific categories.
 */
export const PLACE_CATEGORY_GROUPS = Object.freeze({
  RESTAURANTS: 'restaurants',
  BARS: 'bars',
  NIGHTCLUBS: 'nightclubs',
  CAFES: 'cafes',
  ATTRACTIONS: 'attractions',
  MUSEUMS: 'museums',
  BEACHES: 'beaches',
  ACCOMMODATION: 'accommodation',
  HOTELS: 'hotels',
  HOSTELS: 'hostels',
  GUEST_HOUSES: 'guestHouses',
  APARTMENTS: 'apartments',
  COTTAGES: 'cottages',
  HOSPITALS: 'hospitals',
  PHARMACIES: 'pharmacies',
  POLICE: 'police',
  SHOPPING: 'shopping',
  SUPERMARKETS: 'supermarkets',
  PLAYGROUNDS: 'playgrounds',
  PARKS: 'parks',
  // Experience aliases remain stable across provider implementations.
  NATURE: 'nature',
  ZOOS_AQUARIUMS: 'zoosAquariums',
  SIGHTSEEING: 'sightseeing',
  OUTDOOR: 'outdoor',
  ATMS: 'atms',
  PARKING: 'parking',
  AIRPORTS: 'airports',
  EMBASSIES: 'embassies',
});

export const PLACE_CATEGORY_GROUP_VALUES = Object.freeze(Object.values(PLACE_CATEGORY_GROUPS));
