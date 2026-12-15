import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
      otherCosts={{ low: 66000n, high: 76000n, spendable: 90000n }}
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
it('suggests cheaper entered stays only after the traveller selects an over-budget property', async () => {
  start();
  const [first, second] = await screen.findAllByRole('textbox');
  fireEvent.change(first, { target: { value: '180' } });
  fireEvent.change(second, { target: { value: '130' } });
  fireEvent.click(screen.getByRole('button', { name: 'Stay Recovery' }));
  const select = screen.getByRole('combobox', { name: 'Choose a stay above the budget target' });
  const option = screen.getByRole('option', { name: 'Harbour Hotel' });
  fireEvent.change(select, { target: { value: option.value } });
  expect(screen.getByText('Potential saving: 50.00 · Within accommodation target')).toBeVisible();
  expect(first).toHaveValue('180');
  expect(second).toHaveValue('130');
  fireEvent.change(second, { target: { value: '' } });
  expect(screen.getByText(/No lower entered prices/)).toBeVisible();
  fireEvent.change(first, { target: { value: '140' } });
  expect(screen.queryByRole('button', { name: 'Stay Recovery' })).toBeNull();
  expect(api.getNearbyAccommodation).toHaveBeenCalledTimes(1);
});

it('compares independent entered totals without sending prices or private plan details', async () => {
  start();
  const [first, second] = await screen.findAllByRole('textbox');
  expect(screen.getAllByRole('link')).toHaveLength(1);
  expect(api.getNearbyAccommodation).toHaveBeenCalledWith(
    {
      latitude: 38.7,
      longitude: -9.1,
      radiusMeters: 10000,
      limit: 24,
      language: 'en',
      types: [],
    },
    { signal: expect.any(AbortSignal) },
  );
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

it('recomputes the full range and removes estimates for cleared or invalid totals', async () => {
  start();
  const [first, second] = await screen.findAllByRole('textbox');
  const enter = (field, value) => fireEvent.change(field, { target: { value } });
  enter(first, '139.99');
  expect(screen.getByText('Estimated whole trip · 799.99 – 899.99')).toBeVisible();
  expect(screen.getByText('At least 0.01 left after the reserve.')).toBeVisible();
  enter(second, '140.01');
  expect(screen.getByText('Could exceed the spendable budget by up to 0.01.')).toBeVisible();
  enter(first, '240.01');
  expect(screen.getByText('At least 0.01 over the spendable budget.')).toBeVisible();
  enter(first, '');
  enter(second, '12.001');
  expect(screen.queryByText(/Estimated whole trip/)).toBeNull();
});

it('rejects invalid party sizes and counts children including infants', async () => {
  const { partySize } = await import('../../src/features/planner/traveller-costs.jsx');
  expect(partySize({ adults: 2, childrenAges: [0, 17] })).toBe(4);
  for (const group of [
    null,
    { adults: 1 },
    { adults: 0, childrenAges: [3] },
    { adults: 20, childrenAges: [1] },
    { adults: 1, childrenAges: [18] },
    { adults: 1, childrenAges: Array(13).fill(2) },
  ]) {
    expect(partySize(group)).toBeNull();
  }
});
it('rounds average costs and keeps equal budget shares within available funds', async () => {
  const { TravellerCosts } = await import('../../src/features/planner/traveller-costs.jsx');
  render(
    <TravellerCosts
      travellers={{ adults: 2, childrenAges: [7] }}
      low={10000n}
      high={10001n}
      spendable={10001n}
      sv={true}
      money={(value) => (Number(value) / 100).toFixed(2)}
    />,
  );
  expect(screen.getByText('Genomsnitt per resenär · 33.33 – 33.34')).toBeVisible();
  expect(screen.getByText('Budget per person efter reserven · 33.33')).toBeVisible();
});

it('applies a complete breakdown as a replacement, not an additional accommodation cost', async () => {
  start();
  const [first] = await screen.findAllByRole('textbox');
  fireEvent.change(first, { target: { value: '100' } });
  fireEvent.click(screen.getByRole('button', { name: 'Calculate stay cost: Harbour Hotel' }));
  const apply = screen.getByRole('button', { name: 'Use in budget comparison' });
  expect(apply).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Base price for the entire stay'), {
    target: { value: '120' },
  });
  const charges = [
    ['Taxes excluding city tax', '10'],
    ['City tax', '5'],
    ['Cleaning fees', '5'],
    ['Resort fees', '0'],
    ['Additional guest charges', '0'],
    ['Breakfast charges', '0'],
    ['Other mandatory charges', '0'],
    ['Refundable deposit (separate)', '50'],
    ['Part of total payable at property', '20'],
  ];
  for (const [label, value] of charges) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  expect(apply).toBeDisabled();
  const confirm = screen.getByRole('checkbox', { name: /same dates, guests and rooms/ });
  fireEvent.click(confirm);
  expect(apply).toBeEnabled();
  fireEvent.click(apply);
  expect(first).toHaveValue('140.00');
  expect(screen.getByText('Estimated whole trip · 800.00 – 900.00')).toBeVisible();
  expect(screen.queryByText('Estimated whole trip · 760.00 – 860.00')).toBeNull();
  expect(api.getNearbyAccommodation).toHaveBeenCalledTimes(1);
});

it('cancels the directory lookup when the budget comparison unmounts', async () => {
  api.getNearbyAccommodation.mockReturnValue(new Promise(() => {}));
  const { unmount } = render(
    <NearbyStayComparison
      destination={{ name: 'Lisbon', country: { code: 'PT' } }}
      currency="EUR"
      locale="en"
      target={14000n}
      money={String}
    />,
  );
  fireEvent.click(screen.getByRole('button'));
  await waitFor(() => expect(api.getNearbyAccommodation).toHaveBeenCalledTimes(1));
  const { signal } = api.getNearbyAccommodation.mock.calls[0][1];
  expect(signal.aborted).toBe(false);
  unmount();
  expect(signal.aborted).toBe(true);
});
