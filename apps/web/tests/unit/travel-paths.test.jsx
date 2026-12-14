import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import messages from '../../messages/en.json';
import { TravelPaths } from '../../src/features/home/travel-paths.jsx';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('../../src/lib/recent-searches.js', () => ({
  getRecentSearches: () => [
    { type: 'BUDGET_TRIP', label: 'Budget history', id: '1' },
    { type: 'DESTINATION', label: 'Destination history', id: '2' },
  ],
  rememberRecentSearch: vi.fn(),
  removeRecentSearch: vi.fn(),
}));

it('keeps booking drafts separate from the budget form and its history', () => {
  render(<TravelPaths messages={messages} locale="en" defaultCurrency="SEK" />);
  const button = (name) => screen.getByRole('button', { name });
  const origin = screen.getByPlaceholderText('ARN');
  fireEvent.change(origin, { target: { value: 'ARN' } });
  expect(button('Destination history')).toBeVisible();
  expect(screen.queryByText('Budget history')).toBeNull();
  expect(screen.getByText('Total budget')).not.toBeVisible();
  fireEvent.click(screen.getByRole('link', { name: 'Plan by budget' }));
  expect(origin).not.toBeVisible();
  expect(button('Budget history')).toBeVisible();
  expect(screen.queryByText('Destination history')).toBeNull();
  const region = document.getElementById('budget-planning');
  if (!region) throw new Error('Missing budget panel');
  const panel = within(region);
  fireEvent.change(panel.getByRole('textbox'), { target: { value: 'Stockholm' } });
  fireEvent.change(panel.getByRole('spinbutton', { name: /Total budget/ }), {
    target: { value: '12000' },
  });
  fireEvent.click(button('Standard booking'));
  expect(origin).toHaveValue('ARN');
  fireEvent.click(button('Stays'));
  expect(screen.getByLabelText('Destination city')).toBeVisible();
  expect(screen.getByText('Total budget')).not.toBeVisible();
  expect(push).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('link', { name: 'Plan by budget' }));
  fireEvent.click(panel.getByRole('button'));
  expect(push).toHaveBeenCalledWith(
    '/plan-by-budget?origin=Stockholm&budget=12000&currency=SEK&adults=2&children=0',
  );
});
