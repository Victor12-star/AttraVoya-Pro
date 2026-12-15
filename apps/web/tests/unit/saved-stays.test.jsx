import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';

import { saveCookieConsent, SAVED_STAYS_KEY } from '../../src/lib/cookie-consent.js';
import { readSavedStays, savedStayRecord } from '../../src/lib/saved-stays.js';
import { SavedStays, SaveStayButton } from '../../src/features/stays/saved-stays.jsx';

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
