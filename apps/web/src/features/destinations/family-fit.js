import { STAY_AMENITIES } from '@attravoya/constants';

const allowed = new Set(Object.values(STAY_AMENITIES));

/**
 * A missing or empty amenities list is not evidence that a facility is absent.
 * Keep only exact provider-neutral codes; never infer facilities from property type.
 * @param {unknown} value
 */
export function normalizeStayAmenities(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item) => typeof item === 'string' && allowed.has(item)))];
}

export const FAMILY_CHECKS = [
  { id: 'occupancy', labels: ['Maximum room occupancy', 'Maximalt antal gäster per rum'] },
  { id: 'beds', labels: ['Bed configuration', 'Sängkonfiguration'] },
  { id: 'connecting', labels: ['Connecting rooms', 'Anslutande rum'] },
  { id: 'extra', labels: ['Extra beds', 'Extrasängar'] },
  {
    id: 'family',
    labels: ['Family room', 'Familjerum'],
    amenity: STAY_AMENITIES.FAMILY_ROOM,
  },
  {
    id: 'crib',
    labels: ['Cot or crib', 'Spjälsäng'],
    amenity: STAY_AMENITIES.CRIB_AVAILABLE,
  },
  { id: 'kitchen', labels: ['Kitchen', 'Kök'], amenity: STAY_AMENITIES.KITCHEN },
  {
    id: 'breakfast',
    labels: ['Breakfast available', 'Frukost tillgänglig'],
    amenity: STAY_AMENITIES.BREAKFAST_AVAILABLE,
  },
  {
    id: 'included',
    labels: ['Breakfast included', 'Frukost ingår'],
    amenity: STAY_AMENITIES.BREAKFAST_INCLUDED,
  },
  { id: 'pool', labels: ['Pool', 'Pool'], amenity: STAY_AMENITIES.POOL },
  { id: 'playground', labels: ['Playground', 'Lekplats'] },
  {
    id: 'access',
    labels: ['Step-free access', 'Stegfri tillgång'],
    amenity: STAY_AMENITIES.STEP_FREE_ACCESS,
  },
];

/** @param {unknown} amenities */
export function familyFitEvidence(amenities) {
  const reported = new Set(normalizeStayAmenities(amenities));
  return FAMILY_CHECKS.map((check) => ({
    ...check,
    status: check.amenity && reported.has(check.amenity) ? 'reported' : 'unknown',
  }));
}
