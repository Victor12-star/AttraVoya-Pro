import { fireEvent, render, screen } from '@testing-library/react';
import { it, expect, vi, beforeEach } from 'vitest';

const api = vi.hoisted(() => ({ getNearbyAccommodation: vi.fn(), searchDestinations: vi.fn() }));
vi.mock('../../src/lib/api-client.js', () => ({ apiClient: api }));
const { NearbyStayComparison } =
  await import('../../src/features/planner/nearby-stay-comparison.jsx');
const city = { name: 'Lisbon', countryCode: 'PT', latitude: 38.7, longitude: -9.1 };
function start(locale = 'en') {
  render(
    <NearbyStayComparison
      destination={{ name: 'Lisbon', country: { code: 'PT' } }}
      currency="EUR"
      locale={locale}
      target={14000n}
      money={(value) => (Number(value) / 100).toFixed(2)}
    />,
  );
  fireEvent.click(screen.getByRole('button'));
}
beforeEach(() => {
  api.searchDestinations.mockReset().mockResolvedValue({ destinations: { results: [city] } });
  api.getNearbyAccommodation.mockReset().mockResolvedValue({
    accommodation: {
      results: [
        { name: 'Harbour Hotel', website: 'https://example.com' },
        { name: 'Park Inn', website: 'javascript:bad' },
      ],
    },
  });
});
it('compares independent entered totals without sending prices or private plan details', async () => {
  start();
  const [first, second] = await screen.findAllByRole('textbox');
  expect(screen.getAllByRole('link')).toHaveLength(1);
  expect(api.getNearbyAccommodation).toHaveBeenCalledWith({
    latitude: 38.7,
    longitude: -9.1,
    radiusMeters: 10000,
    limit: 24,
    language: 'en',
    types: [],
  });
  fireEvent.change(first, { target: { value: '139,99' } });
  fireEvent.change(second, { target: { value: '142' } });
  expect(screen.getByText('0.01 below target')).toBeVisible();
  expect(screen.getByText('2.00 above target')).toBeVisible();
  fireEvent.change(first, { target: { value: '0' } });
  expect(screen.queryByText(/below target/)).toBeNull();
  expect(api.getNearbyAccommodation).toHaveBeenCalledTimes(1);
});
it('handles the exact limit in Swedish', async () => {
  start('sv');
  fireEvent.change((await screen.findAllByRole('textbox'))[0], { target: { value: '140' } });
  expect(screen.getByText('Exakt på budgetmålet')).toBeVisible();
});
it.each([[city, city], [{ ...city, countryCode: 'US' }], [{ ...city, latitude: 999 }]])(
  'skips ambiguous or invalid places',
  async (...rows) => {
    api.searchDestinations.mockResolvedValue({ destinations: { results: rows } });
    start();
    expect(await screen.findByText(/uniquely identify/)).toBeVisible();
    expect(api.getNearbyAccommodation).not.toHaveBeenCalled();
  },
);
it('sorts only valid entered totals without moving fields or assuming availability', async () => {
  start();
  const [first, second] = await screen.findAllByRole('textbox');
  expect(screen.getAllByText(/Price unknown/)).toHaveLength(2);
  fireEvent.change(first, { target: { value: '141' } });
  fireEvent.change(second, { target: { value: '139,50' } });
  const summary = screen.getByRole('heading').nextElementSibling;
  expect(summary.firstElementChild).toHaveTextContent('Park Inn · 139.50 · Within target');
  expect(summary.lastElementChild).toHaveTextContent('Harbour Hotel · 141.00 · Exceeds target');
  expect(screen.getAllByRole('textbox')[0]).toBe(first);
  fireEvent.change(second, { target: { value: '' } });
  expect(screen.queryByRole('heading')).toBeNull();
  expect(screen.getAllByText(/Availability not checked/)).toHaveLength(2);
});
