import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';

import {
  RECENT_STAYS_KEY,
  saveCookieConsent,
  SAVED_STAYS_KEY,
} from '../../src/lib/cookie-consent.js';
import {
  readRecentStays,
  readSavedStays,
  rememberViewedStay,
  savedStayRecord,
  toggleSavedStay,
} from '../../src/lib/saved-stays.js';
import { RecentlyViewedStays } from '../../src/features/stays/recently-viewed-stays.jsx';
import { SavedStays, SaveStayButton } from '../../src/features/stays/saved-stays.jsx';

import { parseStayPropertySelection } from '../../src/features/destinations/stay-property-selection.js';

const stay = { provider: 'geoapify', externalId: 'property-1', name: 'Example Hotel' };
const destination = { name: 'Stockholm', countryCode: 'SE' };

beforeEach(() => localStorage.clear());

it('requires consent, saves only public identity and supports removal', () => {
  render(
    <>
      <SaveStayButton stay={stay} destination={destination} locale="en" />
      <SavedStays locale="en" />
    </>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save stay: Example Hotel' }));
  expect(screen.getByText(/Enable preference storage/)).toBeVisible();
  expect(localStorage.getItem(SAVED_STAYS_KEY)).toBeNull();

  saveCookieConsent({ preferences: true });
  fireEvent.click(screen.getByRole('button', { name: 'Save stay: Example Hotel' }));
  expect(readSavedStays()).toEqual([
    {
      ...stay,
      city: 'Stockholm',
      country: 'SE',
    },
  ]);
  expect(screen.getByRole('link', { name: 'Explore accommodation in Stockholm' })).toBeVisible();
  fireEvent.click(screen.getAllByRole('button', { name: 'Remove saved stay: Example Hotel' })[0]);
  expect(readSavedStays()).toEqual([]);
});

it('discards unstable identities and clears favourites when consent is revoked', () => {
  expect(savedStayRecord({ ...stay, externalId: null }, destination)).toBeNull();
  saveCookieConsent({ preferences: true });
  localStorage.setItem(
    SAVED_STAYS_KEY,
    JSON.stringify([{ ...stay, city: 'Stockholm', country: 'SE', price: 500 }]),
  );
  expect(readSavedStays()[0]).not.toHaveProperty('price');
  saveCookieConsent({ preferences: false });
  expect(localStorage.getItem(SAVED_STAYS_KEY)).toBeNull();
  expect(readSavedStays()).toEqual([]);
});

it('records only consented recent property identities, deduplicated and bounded to eight', () => {
  rememberViewedStay(stay, destination);
  expect(localStorage.getItem(RECENT_STAYS_KEY)).toBeNull();
  saveCookieConsent({ preferences: true });
  for (let index = 0; index < 10; index += 1) {
    rememberViewedStay({ ...stay, externalId: String(index) }, destination);
  }
  expect(readRecentStays()).toHaveLength(8);
  expect(readRecentStays()[0].externalId).toBe('9');
  rememberViewedStay({ ...stay, externalId: '5' }, destination);
  expect(readRecentStays()[0].externalId).toBe('5');
  expect(readRecentStays()).toHaveLength(8);
  expect(readSavedStays()).toEqual([]);
  saveCookieConsent({ preferences: false });
  expect(localStorage.getItem(RECENT_STAYS_KEY)).toBeNull();
});

it('clears recent history without deleting saved favourites', () => {
  saveCookieConsent({ preferences: true });
  const record = savedStayRecord(stay, destination);
  expect(toggleSavedStay(record)).toBe('success');
  rememberViewedStay(stay, destination);
  render(<RecentlyViewedStays locale="en" />);
  expect(screen.getByText('Example Hotel')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Clear Stay history' }));
  expect(screen.queryByText('Example Hotel')).toBeNull();
  expect(readRecentStays()).toEqual([]);
  expect(readSavedStays()).toHaveLength(1);
});

it('reopens a saved property using its public search centre and exact identity', () => {
  saveCookieConsent({ preferences: true });
  const centre = { ...destination, latitude: 59.3293, longitude: 18.0686 };
  const record = savedStayRecord(stay, centre);
  expect(toggleSavedStay(record)).toBe('success');
  rememberViewedStay(stay, centre);
  render(
    <>
      <SavedStays locale="en" />
      <RecentlyViewedStays locale="en" />
    </>,
  );
  const links = screen.getAllByRole('link', { name: 'Reopen property: Example Hotel' });
  expect(links).toHaveLength(2);
  for (const link of links) {
    const url = new URL(link.getAttribute('href'), 'https://example.com');
    expect(url.pathname).toBe('/accommodation');
    expect(url.searchParams.get('propertyProvider')).toBe('geoapify');
    expect(url.searchParams.get('propertyId')).toBe('property-1');
    expect(url.searchParams.get('lat')).toBe('59.3293');
  }
});

it('renders identity-only cards without storing or displaying unsupported property media', () => {
  saveCookieConsent({ preferences: true });
  const record = savedStayRecord(stay, destination);
  expect(toggleSavedStay(record)).toBe('success');
  rememberViewedStay(stay, destination);
  render(
    <>
      <SavedStays locale="en" />
      <RecentlyViewedStays locale="en" />
    </>,
  );
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(screen.getAllByText('Example Hotel')).toHaveLength(2);
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.getByRole('button', { name: 'Remove saved stay: Example Hotel' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Clear Stay history' })).toBeVisible();
});

it('rejects malformed supplier identities in both local collections without altering valid IDs', () => {
  saveCookieConsent({ preferences: true });
  const invalid = [
    { ...stay, provider: ' geoapify' },
    { ...stay, externalId: 'property-1 ' },
    { ...stay, provider: 'geo\u0000apify' },
    { ...stay, externalId: 'property\n1' },
  ];
  for (const candidate of invalid) {
    expect(savedStayRecord(candidate, destination)).toBeNull();
    rememberViewedStay(candidate, destination);
    expect(toggleSavedStay({ ...candidate, city: 'Stockholm', country: 'SE' })).toBe('error');
  }
  expect(readRecentStays()).toEqual([]);
  expect(readSavedStays()).toEqual([]);
  const valid = { ...stay, externalId: 'property/1?x=2' };
  const rows = [...invalid, valid].map((row) => ({ ...row, city: 'Stockholm', country: 'SE' }));
  localStorage.setItem(SAVED_STAYS_KEY, JSON.stringify(rows));
  localStorage.setItem(RECENT_STAYS_KEY, JSON.stringify(rows));
  expect(readSavedStays()).toEqual([{ ...valid, city: 'Stockholm', country: 'SE' }]);
  expect(readRecentStays()).toEqual(readSavedStays());
});

it('uses the same supplier identity rules for direct links and saved records', () => {
  const identities = [
    ['geoapify', 'property/1?x=2'],
    ['a:b', 'c'],
    ['a', 'b:c'],
    ['p'.repeat(40), 'x'.repeat(240)],
    ['p'.repeat(41), 'id'],
    ['geoapify', 'x'.repeat(241)],
    ['unknown', 'id'],
    ['', 'id'],
    ['geoapify', ''],
    [' geoapify', 'id'],
    ['geoapify', 'id '],
    ['geoapify', 'id\u0000'],
    [null, 'id'],
    ['geoapify', 123],
  ];
  for (const [provider, externalId] of identities) {
    const selection = parseStayPropertySelection(provider, externalId);
    const record = savedStayRecord({ ...stay, provider, externalId }, destination);
    expect(record ? { provider: record.provider, externalId: record.externalId } : null).toEqual(
      selection,
    );
  }
});
