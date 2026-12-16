import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
  isPreferenceStorageAllowed,
  RECENT_STAYS_KEY,
  saveCookieConsent,
  SAVED_STAYS_EVENT,
  SAVED_STAYS_KEY,
} from '../../src/lib/cookie-consent.js';

beforeEach(() => {
  localStorage.clear();
  saveCookieConsent({ preferences: true });
  localStorage.setItem(SAVED_STAYS_KEY, '[]');
  localStorage.setItem(RECENT_STAYS_KEY, '[]');
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

it('attempts recent history deletion even if saved accommodation deletion fails', () => {
  const removeItem = Storage.prototype.removeItem;
  const remove = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation((key) => {
    if (key === SAVED_STAYS_KEY) throw new Error('Storage unavailable');
    removeItem.call(localStorage, key);
  });
  const dispatch = vi.spyOn(window, 'dispatchEvent');

  expect(() => saveCookieConsent({ preferences: false })).toThrow(
    'Could not update cookie preference storage.',
  );
  expect(remove).toHaveBeenCalledWith(SAVED_STAYS_KEY);
  expect(remove).toHaveBeenCalledWith(RECENT_STAYS_KEY);
  expect(localStorage.getItem(RECENT_STAYS_KEY)).toBeNull();
  expect(isPreferenceStorageAllowed()).toBe(false);
  expect(dispatch).toHaveBeenCalledWith(new Event(SAVED_STAYS_EVENT));
});

it('attempts both deletions even when persisting consent fails', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Storage unavailable');
  });

  expect(() => saveCookieConsent({ preferences: false })).toThrow(
    'Could not update cookie preference storage.',
  );
  expect(localStorage.getItem(SAVED_STAYS_KEY)).toBeNull();
  expect(localStorage.getItem(RECENT_STAYS_KEY)).toBeNull();
  // The write failed, so do not claim that preference withdrawal was persisted.
  expect(isPreferenceStorageAllowed()).toBe(true);
});
