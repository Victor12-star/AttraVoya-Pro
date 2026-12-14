import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import messages from '../../messages/en.json';
import { TravelPaths } from '../../src/features/home/travel-paths.jsx';
import { saveCookieConsent } from '../../src/lib/cookie-consent.js';
import { getRecentSearches } from '../../src/lib/recent-searches.js';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
afterEach(() => {
  window.localStorage.clear();
  push.mockClear();
});

function fill(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));

it('reopens validated standard drafts on the right tab with independent fields', () => {
  saveCookieConsent({ preferences: true });
  render(<TravelPaths messages={messages} locale="en" defaultCurrency="SEK" />);
  const date = new Date(Date.now() + 864000000).toISOString().slice(0, 10);
  const end = new Date(Date.now() + 950400000).toISOString().slice(0, 10);
  fill('Departure airport code', 'ARN');
  fill('Arrival airport code', 'LHR');
  fill('Departure date', date);
  fill('Cabin class', 'business');
  click('Check travel details');
  fill('Arrival airport code', 'CDG');
  click('Stays');
  fill('Destination city', 'Lagos');
  fill('Check-in', date);
  fill('Check-out', end);
  click('Check travel details');
  fill('Destination city', 'Paris');
  click(/ARN → LHR/);
  expect(screen.getByLabelText('Arrival airport code')).toHaveValue('LHR');
  expect(screen.getByLabelText('Cabin class')).toHaveValue('business');
  click(/Lagos/);
  expect(screen.getByLabelText('Destination city')).toHaveValue('Lagos');
  expect(screen.getByLabelText('Check-out')).toHaveValue(end);
  expect(push).not.toHaveBeenCalled();
  expect(getRecentSearches().map((record) => record.type)).toEqual(['ACCOMMODATION', 'FLIGHT']);
  fireEvent.click(screen.getByRole('link', { name: 'Plan by budget' }));
  expect(screen.queryByText(/ARN → LHR/)).toBeNull();
});
