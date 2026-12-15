import { buildDestinationContextHref } from './destination-route.js';

/** @param {unknown} name @param {unknown} latitude @param {unknown} longitude */
function validOrigin(name, latitude, longitude) {
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    name.trim().length > 180 ||
    typeof latitude !== 'number' ||
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90 ||
    typeof longitude !== 'number' ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180
  ) {
    return null;
  }
  return { name: name.trim(), latitude, longitude };
}

/**
 * Retain the verified city context for navigation, but pass a separate origin
 * for nearby searches. A property is not a city or a destination-provider ID.
 * @param {Parameters<typeof buildDestinationContextHref>[1]} destination
 * @param {{name: string, coordinates?: {latitude: number, longitude: number}|null}} stay
 */
export function buildStayNearbyHref(destination, stay) {
  const origin = validOrigin(stay.name, stay.coordinates?.latitude, stay.coordinates?.longitude);
  if (!origin) return null;
  const href = buildDestinationContextHref('/nearby', destination);
  const params = new URLSearchParams({
    nearName: origin.name,
    nearLat: String(origin.latitude),
    nearLng: String(origin.longitude),
  });
  return `${href}&${params}`;
}

/** @param {unknown} value */
function coordinate(value) {
  return typeof value === 'string' && value.trim() ? Number(value) : NaN;
}

/**
 * Reject partial, repeated and out-of-range property coordinates rather than
 * silently interpreting missing values as zero or using the city centre.
 * @param {Record<string, unknown>|null|undefined} params
 */
export function parseStayNearbyOrigin(params) {
  if (!params || !['nearName', 'nearLat', 'nearLng'].some((key) => key in params)) {
    return { status: 'absent', origin: null };
  }
  const origin = validOrigin(
    params.nearName,
    coordinate(params.nearLat),
    coordinate(params.nearLng),
  );
  return { status: origin ? 'valid' : 'invalid', origin };
}
