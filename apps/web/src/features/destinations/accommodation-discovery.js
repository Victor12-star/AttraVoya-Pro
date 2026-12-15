import { ACCOMMODATION_TYPES } from '@attravoya/constants';

import { buildDestinationContextHref } from './destination-route.js';

// Keep this list aligned with the filters supported by the existing property directory.
// Other accommodation concepts must not be sent as unsupported inventory filters.
export const DIRECTORY_TYPES = Object.freeze([
  ACCOMMODATION_TYPES.HOTEL,
  ACCOMMODATION_TYPES.GUEST_HOUSE,
  ACCOMMODATION_TYPES.HOSTEL,
  ACCOMMODATION_TYPES.SHORT_TERM_RENTAL,
  ACCOMMODATION_TYPES.COTTAGE,
]);

/** @param {unknown} value */
export function parseDirectoryType(value) {
  if (typeof value !== 'string') return null;
  return DIRECTORY_TYPES.some((type) => type === value) ? value : null;
}

/** @param {Parameters<typeof buildDestinationContextHref>[1]} destination @param {unknown} type */
export function buildAccommodationHref(destination, type) {
  const href = buildDestinationContextHref('/accommodation', destination);
  const supportedType = parseDirectoryType(type);
  return supportedType ? `${href}&type=${encodeURIComponent(supportedType)}` : href;
}
