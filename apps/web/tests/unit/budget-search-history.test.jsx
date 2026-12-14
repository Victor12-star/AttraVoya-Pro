import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import messages from '../../messages/en.json';
import { BudgetQuickForm } from '../../src/features/home/budget-quick-form.jsx';
import { RecentSearches } from '../../src/features/home/recent-searches.jsx';
import { saveCookieConsent } from '../../src/lib/cookie-consent.js';
import { getRecentSearches, rememberRecentSearch } from '../../src/lib/recent-searches.js';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
afterEach(() => {
  window.localStorage.clear();
  push.mockClear();
});

it('reopens the same family budget and clears only budget history', () => {
  saveCookieConsent({ preferences: true });
  rememberRecentSearch({ type: 'DESTINATION', label: 'Lagos', criteria: { query: 'Lagos' } });
  const form = render(<BudgetQuickForm messages={messages} currency="SEK" />);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Stockholm' } });
  fireEvent.change(screen.getByRole('spinbutton', { name: /Total budget/ }), {
    target: { value: '23000' },
  });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Adults' }), { target: { value: '3' } });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Children' }), {
    target: { value: '2' },
  });
  fireEvent.click(screen.getByRole('button'));
  form.unmount();
  render(<RecentSearches messages={messages.common} budget />);
  expect(screen.queryByText('Lagos')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Stockholm.*Adults 3.*Children 2/ }));
  expect(push).toHaveBeenNthCalledWith(
    2,
    '/plan-by-budget?origin=Stockholm&budget=23000&currency=SEK&adults=3&children=2',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(getRecentSearches().map((item) => item.label)).toEqual(['Lagos']);
});

it('uses only counts when reopening older searches', () => {
  saveCookieConsent({ preferences: true });
  rememberRecentSearch({
    type: 'BUDGET_TRIP',
    label: 'Older plan',
    criteria: { adultCount: 2, childAges: [4, 7] },
  });
  render(<RecentSearches messages={messages.common} budget />);
  fireEvent.click(screen.getByText('Older plan'));
  expect(push).toHaveBeenCalledWith('/plan-by-budget?adults=2&children=2');
});

it('does not store family searches without preference consent', () => {
  rememberRecentSearch({
    type: 'BUDGET_TRIP',
    label: 'Private plan',
    criteria: { adultCount: 2, childCount: 1 },
  });
  saveCookieConsent({ preferences: true });
  expect(getRecentSearches()).toEqual([]);
});

it('retains the latest eight searches independently for both paths', () => {
  saveCookieConsent({ preferences: true });
  for (let i = 0; i < 10; i += 1) {
    rememberRecentSearch({ type: 'DESTINATION', label: `City ${i}` });
    rememberRecentSearch({ type: 'BUDGET_TRIP', label: `Plan ${i}` });
  }
  const labels = getRecentSearches().map((item) => item.label);
  expect(labels).toHaveLength(16);
  expect(labels.slice(0, 2)).toEqual(['Plan 9', 'City 9']);
  expect(labels.slice(-2)).toEqual(['Plan 2', 'City 2']);
});

it('clears only standard searches even when the two paths share a record ID', () => {
  saveCookieConsent({ preferences: true });
  rememberRecentSearch({ type: 'BUDGET_TRIP', label: 'Family plan', id: 'shared' });
  rememberRecentSearch({ type: 'DESTINATION', label: 'Stockholm', id: 'shared' });
  render(<RecentSearches messages={messages.common} />);
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(getRecentSearches().map((item) => item.label)).toEqual(['Family plan']);
});

it('retains and displays all eight plans after flights, stays and destinations fill up', () => {
  saveCookieConsent({ preferences: true });
  for (const type of ['BUDGET_TRIP', 'ACCOMMODATION', 'FLIGHT', 'DESTINATION']) {
    for (let index = 0; index < 10; index += 1) {
      rememberRecentSearch({ type, label: `${type} ${index}` });
    }
  }
  const records = getRecentSearches();
  expect(records).toHaveLength(32);
  expect(records.filter((item) => item.type === 'ACCOMMODATION')).toHaveLength(8);
  render(<RecentSearches messages={messages.common} budget />);
  expect(screen.getAllByRole('button', { name: /BUDGET_TRIP/ })).toHaveLength(8);
  expect(screen.queryByText('BUDGET_TRIP 1')).toBeNull();
  expect(screen.queryByText('FLIGHT 9')).toBeNull();
});
