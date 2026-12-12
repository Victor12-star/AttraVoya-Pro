import { describe, expect, it } from 'vitest';

import { buildBudgetGuard } from './budget-guard.js';

const budget = {
  id: 'fixture-plan',
  budgetAmount: '10000.00',
  safetyReservePercent: '10.00',
  budgetCurrency: { code: 'SEK' },
  childrenAges: [5],
};

const spending = {
  currencyCode: 'SEK',
  recordedSpend: '3000.00',
  outstandingCommittedCost: '2500.00',
  remainingDays: 3,
};

describe('budget guard planning envelope', () => {
  it('protects the reserve and accounts for outstanding costs without inventing a forecast', () => {
    expect(buildBudgetGuard(budget, spending)).toMatchObject({
      status: 'WITHIN_PROTECTED_BUDGET',
      protectedReserve: '1000.00',
      spendableBudget: '9000.00',
      allocatedTotal: '5500.00',
      remainingSpendable: '3500.00',
      dailyUnallocatedAllowance: '1166.66',
      provenance: { forecast: false, livePricesUsed: false, completeTripCostVerified: false },
    });
  });

  it.each([
    ['9000.00', '0.00', 'NO_UNALLOCATED_BUDGET'],
    ['8000.00', '1500.00', 'RESERVE_AT_RISK'],
    ['8500.00', '2000.00', 'TOTAL_BUDGET_AT_RISK'],
    ['9000.01', '0.00', 'RESERVE_BREACHED'],
    ['10000.01', '0.00', 'TOTAL_BUDGET_EXCEEDED'],
  ])('distinguishes actual from committed budget pressure: %s + %s', (spent, cost, status) => {
    const result = buildBudgetGuard(budget, {
      ...spending,
      recordedSpend: spent,
      outstandingCommittedCost: cost,
    });
    expect(result.status).toBe(status);
    expect(result.remainingSpendable).toBe('0.00');
    expect(result.dailyUnallocatedAllowance).toBe('0.00');
  });

  it('reports exact excesses over both the spendable and total budgets', () => {
    const result = buildBudgetGuard(budget, {
      ...spending,
      recordedSpend: '9500.00',
      outstandingCommittedCost: '800.00',
    });
    expect(result).toMatchObject({
      recordedAboveSpendable: '500.00',
      allocatedAboveSpendable: '1300.00',
      recordedAboveTotal: '0.00',
      allocatedAboveTotal: '300.00',
    });
  });

  it('does not divide by zero or allocate a daily amount after the trip ends', () => {
    expect(
      buildBudgetGuard(budget, { ...spending, remainingDays: 0 }).dailyUnallocatedAllowance,
    ).toBeNull();
  });

  it('rejects mixed currencies and invalid or unexpected spending inputs', () => {
    for (const invalid of [
      { ...spending, currencyCode: 'EUR' },
      { ...spending, recordedSpend: '-1.00' },
      { ...spending, recordedSpend: '1.001' },
      { ...spending, recordedSpend: '90071992547409.92' },
      { ...spending, remainingDays: -1 },
      { ...spending, remainingDays: 366 },
      { ...spending, remainingDays: 1.5 },
      { ...spending, livePrice: true },
    ]) {
      expect(() => buildBudgetGuard(budget, invalid)).toThrow();
    }
  });

  it('rejects combined costs above the exact planning range', () => {
    expect(() =>
      buildBudgetGuard(budget, {
        ...spending,
        recordedSpend: '90071992547409.91',
        outstandingCommittedCost: '0.01',
      }),
    ).toThrow(RangeError);
  });
});
