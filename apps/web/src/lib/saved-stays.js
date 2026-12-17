import {
  isPreferenceStorageAllowed,
  RECENT_STAYS_KEY,
  SAVED_STAYS_EVENT,
  SAVED_STAYS_KEY,
} from './cookie-consent.js';
import { parseStayPropertySelection } from './stay-property-identity.js';

// Bound device-local favourites and recent history independently.
const LIMIT = 30;
const RECENT_LIMIT = 8;

function boundedText(value, max) {
  return typeof value === 'string' && value.trim().length <= max ? value.trim() : '';
}

/**
 * Persist only a stable supplier identity and public destination context.
 * Never save index-based fallback keys, rates, photos or traveller details.
 */
export function savedStayRecord(stay, destination) {
  const identity = parseStayPropertySelection(stay?.provider, stay?.externalId);
  if (!identity) return null;
  const { provider, externalId } = identity;
  const name = boundedText(stay?.name, 180);
  const city = boundedText(destination?.name, 120);
  const country = boundedText(destination?.countryCode, 2).toUpperCase();
  if (!name || !city) return null;
  if (!/^[A-Z]{2}$/.test(country)) return null;
  // Public search-centre coordinates allow a fresh lookup of the same property.
  // Older saved records without coordinates remain valid and use city discovery.
  const latitude = destination?.latitude;
  const longitude = destination?.longitude;
  const validCentre =
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180;
  const record = { provider, externalId, name, city, country };
  return validCentre ? { ...record, latitude, longitude } : record;
}

// Encode both supplier identity fields as a tuple to avoid delimiter collisions.
export function savedStayKey(stay) {
  return JSON.stringify([stay.provider, stay.externalId]);
}

// Treat stored JSON as untrusted input and revalidate every retained record after consent checks.
function readStayCollection(storageKey, limit) {
  if (typeof window === 'undefined' || !isPreferenceStorageAllowed()) return [];
  try {
    const rows = JSON.parse(window.localStorage.getItem(storageKey) ?? '[]');
    if (!Array.isArray(rows)) return [];
    const seen = new Set();
    return rows.slice(0, limit).flatMap((row) => {
      const record = savedStayRecord(row, {
        name: row?.city,
        countryCode: row?.country,
        latitude: row?.latitude,
        longitude: row?.longitude,
      });
      if (!record || seen.has(savedStayKey(record))) return [];
      seen.add(savedStayKey(record));
      return [record];
    });
  } catch {
    return [];
  }
}

export function readSavedStays() {
  return readStayCollection(SAVED_STAYS_KEY, LIMIT);
}

export function readRecentStays() {
  return readStayCollection(RECENT_STAYS_KEY, RECENT_LIMIT);
}

/**
 * Record explicit property opens only, never passive impressions or searches.
 * Keep history local, bounded and separate from the user's saved favourites.
 */
export function rememberViewedStay(stay, destination) {
  if (typeof window === 'undefined' || !isPreferenceStorageAllowed()) return;
  const record = savedStayRecord(stay, destination);
  if (!record) return;
  try {
    const key = savedStayKey(record);
    const previous = readRecentStays().filter((row) => savedStayKey(row) !== key);
    const next = [record, ...previous].slice(0, RECENT_LIMIT);
    window.localStorage.setItem(RECENT_STAYS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(SAVED_STAYS_EVENT));
  } catch {
    // Optional history must never prevent the requested property from opening.
  }
}

// Remove browsing history without affecting favourites; signal browser storage failures.
export function clearRecentStays() {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.removeItem(RECENT_STAYS_KEY);
    window.dispatchEvent(new Event(SAVED_STAYS_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function recentStaysSnapshot() {
  return JSON.stringify(readRecentStays());
}

// Validate again at the write boundary, then add or remove a record within the collection limit.
export function toggleSavedStay(record) {
  if (typeof window === 'undefined' || !isPreferenceStorageAllowed()) return 'consent';
  const safe = savedStayRecord(record, {
    name: record?.city,
    countryCode: record?.country,
    latitude: record?.latitude,
    longitude: record?.longitude,
  });
  if (!safe) return 'error';
  try {
    const rows = readSavedStays();
    const key = savedStayKey(safe);
    const exists = rows.some((row) => savedStayKey(row) === key);
    if (!exists && rows.length >= LIMIT) return 'limit';
    const next = exists ? rows.filter((row) => savedStayKey(row) !== key) : [safe, ...rows];
    window.localStorage.setItem(SAVED_STAYS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(SAVED_STAYS_EVENT));
    return 'success';
  } catch {
    return 'error';
  }
}

// A string snapshot is referentially stable for useSyncExternalStore.
export function savedStaysSnapshot() {
  return JSON.stringify(readSavedStays());
}

// Observe cross-tab storage changes and same-tab notifications; return a listener cleanup.
export function subscribeSavedStays(callback) {
  window.addEventListener('storage', callback);
  window.addEventListener(SAVED_STAYS_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(SAVED_STAYS_EVENT, callback);
  };
}
