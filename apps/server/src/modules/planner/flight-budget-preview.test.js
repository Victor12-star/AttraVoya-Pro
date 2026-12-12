import { expect, it } from 'vitest';

import { previewFlightBudget } from './flight-budget-preview.js';

const identity = { userId: 'owner', sessionId: 'session' };
const context = {
  ...identity,
  reviewReference: 'review',
  excludesReviewedFlight: true,
  record: {
    id: 'plan',
    budgetAmount: '1000.00',
    safetyReservePercent: '10.00',
    budgetCurrency: { code: 'GBP' },
  },
  spending: {
    currencyCode: 'GBP',
    recordedSpend: '500.00',
    outstandingCommittedCost: '100.00',
    remainingDays: 2,
  },
};
const flight = {
  mode: 'TEST',
  bookable: false,
  availabilityGuaranteed: false,
  currency: 'GBP',
  fareTotal: '150.00',
  selectedBaggageTotal: '15.25',
  previewTotal: '165.25',
};
it.each([
  ['165.25', '134.75', '0.00', '0.00'],
  ['300.00', '0.00', '0.00', '0.00'],
  ['325.25', '0.00', '25.25', '0.00'],
  ['401.00', '0.00', '101.00', '1.00'],
])(
  'projects %s without modifying commitments',
  (previewTotal, remainingSpendable, aboveSpendable, aboveTotal) => {
    const result = previewFlightBudget(context, identity, 'review', {
      ...flight,
      previewTotal,
      fareTotal: previewTotal,
      selectedBaggageTotal: '0.00',
    });
    expect(result).toMatchObject({ remainingSpendable, aboveSpendable, aboveTotal });
    expect(context.spending.outstandingCommittedCost).toBe('100.00');
  },
);
it.each([
  { userId: 'other' },
  { sessionId: 'other' },
  { reviewReference: 'different' },
  { excludesReviewedFlight: false },
])('requires a matching baseline excluding this flight', (change) => {
  expect(previewFlightBudget({ ...context, ...change }, identity, 'review', flight)).toBeNull();
});
it.each([{ currency: 'EUR' }, { previewTotal: '150.00' }, { bookable: true }, { mode: 'LIVE' }])(
  'withholds incompatible quotes',
  (change) => {
    expect(previewFlightBudget(context, identity, 'review', { ...flight, ...change })).toBeNull();
  },
);
