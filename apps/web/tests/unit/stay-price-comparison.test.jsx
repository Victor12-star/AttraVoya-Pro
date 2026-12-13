import { render, screen } from '@testing-library/react';
import { it, expect } from 'vitest';
import { StayPriceComparison } from '../../src/features/flights/stay-price-comparison.jsx';

const now = Date.parse('2030-01-01T10:00:00Z');
const expiry = '2030-01-01T11:00:00Z';
const row = {
  name: 'Hotel',
  mode: 'TEST',
  priceStatus: 'SEARCH_ONLY',
  reference: 'a',
  bookable: false,
  expiresAt: expiry,
  referenceExpiresAt: expiry,
  totalAmount: '99.99',
  currency: 'GBP',
};
const budget = {
  currency: 'GBP',
  basis: 'RECORDED_SPEND_PLUS_TEST_FLIGHT',
  remainingSpendable: '100.00',
  aboveSpendable: '0.00',
  aboveTotal: '0.00',
  stayAllowance: { protectedReserve: '5.00' },
};
it('sorts preliminary totals and expires the comparison', () => {
  const rows = [{ ...row, reference: 'b', totalAmount: '101.00' }, row];
  const { rerender } = render(
    <StayPriceComparison rows={rows} now={now} budget={budget} sv={false} />,
  );
  expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('Left 0.01 GBP');
  expect(screen.getAllByRole('listitem')[1]).toHaveTextContent('Over by 1.00 GBP');
  rerender(<StayPriceComparison rows={rows} now={Date.parse(expiry)} budget={budget} sv={false} />);
  expect(screen.queryByRole('list')).toBeNull();
});
it('skips foreign currencies, live inventory, malformed prices and expired references', () => {
  const rows = [
    { ...row, currency: 'USD' },
    { ...row, mode: 'LIVE' },
    { ...row, totalAmount: '1.234' },
    { ...row, referenceExpiresAt: new Date(now).toISOString() },
  ];
  render(<StayPriceComparison rows={rows} budget={budget} now={now} sv={false} />);
  expect(screen.queryByRole('list')).toBeNull();
});
it('requires a verified lodging allowance', () => {
  render(
    <StayPriceComparison
      rows={[row]}
      budget={{ ...budget, stayAllowance: undefined }}
      now={now}
      sv={false}
    />,
  );
  expect(screen.queryByRole('list')).toBeNull();
});
