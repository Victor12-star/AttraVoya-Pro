import { describe, expect, it, vi } from 'vitest';

import { createTripSpendingSnapshotRepository } from './trip-spending-snapshot.repository.js';
import { createTripSpendingSnapshotService } from './trip-spending-snapshot.js';

const identity = { userId: 'owner-a', tripId: 'trip-a' };
const trip = {
  id: identity.tripId,
  userId: identity.userId,
  budgetLimit: '10000.00',
  budgetCurrency: { code: 'SEK' },
  budgetPlans: [{ reserveAmount: '1000.00' }],
  expenses: [
    { amount: '1000.01', currency: { code: 'SEK' } },
    { amount: '1999.99', currency: { code: 'SEK' } },
  ],
};

/** @param {(Omit<typeof trip, 'budgetLimit'> & {budgetLimit: string | null}) | null} record */
function fixture(record = trip) {
  const findFirst = vi.fn(async () => record);
  const repository = createTripSpendingSnapshotRepository({ trip: { findFirst } });
  return { findFirst, getSnapshot: createTripSpendingSnapshotService(repository) };
}

describe('isolated owner-scoped trip spending snapshot', () => {
  it('reads only owned budget and expense fields and leaves commitments unknown', async () => {
    const f = fixture();
    expect(await f.getSnapshot(identity)).toMatchObject({
      status: 'RECORDED_SPEND_ONLY',
      recordedSpend: '3000.00',
      protectedReserve: '1000.00',
      remainingBeforeOutstandingCosts: '6000.00',
      outstandingCommittedCost: null,
      dailyUnallocatedAllowance: null,
      completeTripCostVerified: false,
    });
    expect(f.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'trip-a', userId: 'owner-a' },
        select: expect.objectContaining({
          expenses: expect.objectContaining({ take: 1001 }),
          budgetPlans: expect.objectContaining({ where: { isCurrent: true }, take: 2 }),
        }),
      }),
    );
  });

  it('rejects missing trips and a repository returning another owner or trip', async () => {
    for (const record of [null, { ...trip, userId: 'other' }, { ...trip, id: 'other' }]) {
      await expect(fixture(record).getSnapshot(identity)).rejects.toMatchObject({
        code: 'NOT_FOUND',
      });
    }
  });

  it('rejects missing identity before accessing the repository', async () => {
    const f = fixture();
    await expect(f.getSnapshot({ ...identity, userId: '' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(f.findFirst).not.toHaveBeenCalled();
  });

  it('does not silently sum expenses in different currencies', async () => {
    const record = {
      ...trip,
      expenses: [...trip.expenses, { amount: '20', currency: { code: 'EUR' } }],
    };
    expect(await fixture(record).getSnapshot(identity)).toMatchObject({
      status: 'INSUFFICIENT_DATA',
      reason: 'MIXED_CURRENCIES',
      recordedSpend: null,
      remainingBeforeOutstandingCosts: null,
    });
  });

  it('requires exactly one valid current reserve and an explicit budget', async () => {
    for (const record of [
      { ...trip, budgetLimit: null },
      { ...trip, budgetPlans: [] },
      { ...trip, budgetPlans: [...trip.budgetPlans, ...trip.budgetPlans] },
      { ...trip, budgetPlans: [{ reserveAmount: '10001.00' }] },
    ]) {
      expect(await fixture(record).getSnapshot(identity)).toMatchObject({
        status: 'INSUFFICIENT_DATA',
        recordedSpend: null,
        dailyUnallocatedAllowance: null,
      });
    }
  });

  it('refuses truncated expense totals and invalid amounts', async () => {
    const expense = trip.expenses[0];
    for (const expenses of [
      Array.from({ length: 1001 }, () => expense),
      [{ ...expense, amount: '-5.00' }],
      [{ ...expense, amount: '1.001' }],
    ]) {
      expect(await fixture({ ...trip, expenses }).getSnapshot(identity)).toMatchObject({
        status: 'INSUFFICIENT_DATA',
        recordedSpend: null,
      });
    }
  });

  it('distinguishes a recorded reserve breach from an exceeded total', async () => {
    const record = {
      ...trip,
      expenses: [{ amount: '9500.00', currency: { code: 'SEK' } }],
    };
    expect(await fixture(record).getSnapshot(identity)).toMatchObject({
      recordedReserveBreach: true,
      recordedTotalBreach: false,
      remainingBeforeOutstandingCosts: '0.00',
    });
  });
});
