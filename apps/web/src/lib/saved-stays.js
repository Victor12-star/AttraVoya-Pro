import { isPreferenceStorageAllowed } from './cookie-consent.js';

export const SAVED_STAYS_KEY = 'attravoya_saved_stays_v1';
export const SAVED_STAYS_EVENT = 'attravoya:saved-stays';
const LIMIT = 30;

function boundedText(value, max) {
  return typeof value === 'string' && value.trim().length <= max ? value.trim() : '';
}

/**
 * Persist only a stable supplier identity and public destination context.
 * Never save index-based fallback keys, rates, photos or traveller details.
 */
export function savedStayRecord(stay, destination) {
  const provider = boundedText(stay?.provider, 40);
  const externalId = boundedText(stay?.externalId, 240);
  const name = boundedText(stay?.name, 180);
  const city = boundedText(destination?.name, 120);
  const country = boundedText(destination?.countryCode, 2).toUpperCase();
  if (!provider || provider === 'unknown' || !externalId || !name || !city) return null;
  if (!/^[A-Z]{2}$/.test(country)) return null;
  return { provider, externalId, name, city, country };
}

export function savedStayKey(stay) {
  return JSON.stringify([stay.provider, stay.externalId]);
}

export function readSavedStays() {
  if (typeof window === 'undefined' || !isPreferenceStorageAllowed()) return [];
  try {
    const rows = JSON.parse(window.localStorage.getItem(SAVED_STAYS_KEY) ?? '[]');
    if (!Array.isArray(rows)) return [];
    const seen = new Set();
    return rows.slice(0, LIMIT).flatMap((row) => {
      const record = savedStayRecord(row, { name: row?.city, countryCode: row?.country });
      if (!record || seen.has(savedStayKey(record))) return [];
      seen.add(savedStayKey(record));
      return [record];
    });
  } catch {
    return [];
  }
}

export function toggleSavedStay(record) {
  if (typeof window === 'undefined' || !isPreferenceStorageAllowed()) return 'consent';
  const safe = savedStayRecord(record, { name: record?.city, countryCode: record?.country });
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

export function subscribeSavedStays(callback) {
  window.addEventListener('storage', callback);
  window.addEventListener(SAVED_STAYS_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(SAVED_STAYS_EVENT, callback);
  };
}
