import { NotFoundError } from '../../errors/app-error.js';

const MAX_CENTS = BigInt(Number.MAX_SAFE_INTEGER);
const MAX_EXPENSES = 1000;

function readAmount(value) {
  if (value == null) return null;
  const text = String(value);
  if (text.length > 17) return null;
  const parts = text.split('.');
  const [whole, fraction = ''] = parts;
  if (parts.length > 2 || !/^\d{1,14}$/.test(whole)) return null;
  if (parts.length === 2 && !/^\d{1,2}$/.test(fraction)) return null;
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  return cents <= MAX_CENTS ? cents : null;
}

function formatAmount(value) {
  return `${value / 100n}.${String(value % 100n).padStart(2, '0')}`;
}

/**
 * Read-only snapshot. Fetch the trip and bounded relations through one
 * owner-scoped repository operation. Do not treat unknown commitments as zero.
 */
export function createTripSpendingSnapshotService(repository) {
  if (typeof repository?.getOwnedSpendingSnapshot !== 'function') {
    throw new TypeError('An owned spending repository is required.');
  }

  return async function getSnapshot({ userId, tripId }) {
    if (typeof userId !== 'string' || !userId || typeof tripId !== 'string' || !tripId) {
      throw new NotFoundError('The requested trip was not found.');
    }

    const record = await repository.getOwnedSpendingSnapshot({ userId, tripId });
    if (!record || record.id !== tripId || record.userId !== userId) {
      throw new NotFoundError('The requested trip was not found.');
    }

    const currencyCode = record.budgetCurrency?.code;
    const total = readAmount(record.budgetLimit);
    const plans = record.budgetPlans;
    const reserve =
      Array.isArray(plans) && plans.length === 1 ? readAmount(plans[0].reserveAmount) : null;

    let reason = null;
    let spent = 0n;
    if (!/^[A-Z]{3}$/.test(currencyCode ?? '') || total === null) {
      reason = 'MISSING_BUDGET';
    } else if (reserve === null || reserve > total) {
      reason = 'MISSING_OR_INVALID_CURRENT_RESERVE';
    } else if (!Array.isArray(record.expenses) || record.expenses.length > MAX_EXPENSES) {
      reason = 'EXPENSE_LIMIT_EXCEEDED';
    } else {
      for (const expense of record.expenses) {
        const amount = readAmount(expense.amount);
        if (expense.currency?.code !== currencyCode) {
          reason = 'MIXED_CURRENCIES';
          break;
        }
        if (amount === null || spent + amount > MAX_CENTS) {
          reason = 'INVALID_EXPENSE_AMOUNT';
          break;
        }
        spent += amount;
      }
    }

    const ready = reason === null && total !== null && reserve !== null;
    const spendable = ready ? total - reserve : 0n;
    const remaining = spendable > spent ? spendable - spent : 0n;
    return {
      tripId,
      status: ready ? 'RECORDED_SPEND_ONLY' : 'INSUFFICIENT_DATA',
      reason,
      currencyCode: /^[A-Z]{3}$/.test(currencyCode ?? '') ? currencyCode : null,
      totalBudget: total === null ? null : formatAmount(total),
      protectedReserve: ready ? formatAmount(reserve) : null,
      recordedSpend: ready ? formatAmount(spent) : null,
      remainingBeforeOutstandingCosts: ready ? formatAmount(remaining) : null,
      recordedReserveBreach: ready ? spent > spendable : null,
      recordedTotalBreach: ready ? spent > total : null,
      hasAccommodationExpense:
        ready && record.expenses.some((expense) => expense.category === 'ACCOMMODATION'),
      excludesFlightExpenses:
        ready &&
        record.expenses.every((expense) =>
          [
            'ACCOMMODATION',
            'FOOD',
            'LOCAL_TRANSPORT',
            'ACTIVITIES',
            'CHILDREN_ACTIVITIES',
            'AIRPORT_TRANSFER',
            'TRAVEL_INSURANCE',
            'SAFETY_RESERVE',
          ].includes(expense.category),
        ),
      outstandingCommittedCost: null,
      dailyUnallocatedAllowance: null,
      completeTripCostVerified: false,
    };
  };
}
