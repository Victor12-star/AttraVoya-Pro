import { STAY_AMENITIES } from '@attravoya/constants';

import { parseDirectoryType } from './accommodation-discovery.js';
import { normalizeStayAmenities } from './family-fit.js';

// Reuse provider-neutral facility codes with localized labels across recommendations and filters.
export const SMART_AMENITIES = [
  {
    code: STAY_AMENITIES.FAMILY_ROOM,
    labels: ['Family room', 'Familjerum', 'غرفة عائلية'],
  },
  { code: STAY_AMENITIES.KITCHEN, labels: ['Kitchen', 'Kök', 'مطبخ'] },
  {
    code: STAY_AMENITIES.CRIB_AVAILABLE,
    labels: ['Cot or crib', 'Spjälsäng', 'سرير أطفال'],
  },
  {
    code: STAY_AMENITIES.STEP_FREE_ACCESS,
    labels: ['Step-free access', 'Stegfri tillgång', 'دخول دون درجات'],
  },
  { code: STAY_AMENITIES.POOL, labels: ['Pool', 'Pool', 'مسبح'] },
];

/**
 * Recommend only from the current directory results and explicitly chosen
 * preferences. Unknown amenity data is neither a match nor a rejection.
 * Distance refers to the directory search origin, not a landmark or travel time.
 * @param {any[]} stays
 * @param {{type: string, amenities: string[], near: boolean}} preferences
 */
export function recommendStays(stays, preferences) {
  // Interpret only recognized property types and explicitly selected supported amenities.
  const type = parseDirectoryType(preferences.type);
  const desired = SMART_AMENITIES.filter((item) => preferences.amenities.includes(item.code));
  if (!type && !desired.length && !preferences.near) return [];
  return stays
    .filter((stay) => !type || stay.accommodationType === type)
    // Build evidence for each candidate without assuming that unreported facilities are absent.
    .map((stay) => {
      const amenities = normalizeStayAmenities(stay.amenities);
      const matches = desired.filter((item) => amenities.includes(item.code));
      const unknown = desired.filter((item) => !amenities.includes(item.code));
      const distance =
        typeof stay.distanceMeters === 'number' &&
        Number.isFinite(stay.distanceMeters) &&
        stay.distanceMeters >= 0
          ? stay.distanceMeters
          : null;
      return { stay, matches, unknown, type, distance };
    })
    .filter((row) => row.type || row.matches.length || (preferences.near && row.distance !== null))
    // Rank by reported facility matches first; distance breaks ties only if requested.
    .sort((a, b) => {
      const evidence = b.matches.length - a.matches.length;
      if (evidence || !preferences.near) return evidence;
      return (a.distance ?? Infinity) - (b.distance ?? Infinity) || 0;
    })
    .slice(0, 3);
}
