import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import messages from '../../messages/en.json';
import { StandardSearch } from '../../src/features/flights/standard-search.jsx';
import { saveCookieConsent } from '../../src/lib/cookie-consent.js';
import { getRecentSearches, rememberRecentSearch } from '../../src/lib/recent-searches.js';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
afterEach(() => {
  window.localStorage.clear();
  push.mockClear();
});

it.each([
  ['flight', 'ARN → LHR', 'Lagos', 'Arrival airport code', 'LHR'],
  ['stay', 'Lagos', 'ARN → LHR', 'Destination city', 'Lagos'],
])('restores and clears only the %s page history', (kind, label, other, field, value) => {
  saveCookieConsent({ preferences: true });
  rememberRecentSearch({
    type: 'FLIGHT',
    label: 'ARN → LHR',
    criteria: { origin: 'ARN', destination: 'LHR' },
  });
  rememberRecentSearch({
    type: 'ACCOMMODATION',
    label: 'Lagos',
    criteria: { city: 'Lagos', rooms: 2 },
  });
  rememberRecentSearch({ type: 'BUDGET_TRIP', label: 'Budget plan' });
  render(<StandardSearch kind={kind} locale="en" messages={messages.common} />);
  expect(screen.queryByText('Budget plan')).toBeNull();
  expect(screen.queryByText(other)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: label }));
  expect(screen.getByLabelText(field)).toHaveValue(value);
  expect(push).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(getRecentSearches().map((record) => record.label)).toEqual(['Budget plan', other]);
  expect(screen.queryByText(label)).toBeNull();
});
