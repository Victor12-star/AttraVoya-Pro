import { z } from 'zod';

import { buildBudgetEnvelope } from './budget-allocation.js';

const MAX_CENTS = BigInt(Number.MAX_SAFE_INTEGER);
const money = z.string().regex(/^[0-9]{1,14}\.[0-9]{2}$/);
// Require a complete reconciled spending summary; reject unexpected fields.
const spendingSchema = z
  .object({
    currencyCode: z.string().regex(/^[A-Z]{3}$/),
    recordedSpend: money,
    outstandingCommittedCost: money,
    remainingDays: z.number().int().min(0).max(365),
  })
  .strict();

function toCents(value) {
  const cents = BigInt(value.replace('.', ''));
  if (cents > MAX_CENTS) throw new RangeError('Spending exceeds the supported planning range.');
  return cents;
}

function formatCents(value) {
  return `${value / 100n}.${String(value % 100n).padStart(2, '0')}`;
}

function nonNegative(value) {
  return value > 0n ? value : 0n;
}

/**
 * Pure planning calculation, not a financial transaction or a price forecast.
 * The caller must supply an owned budget record and a reconciled spending
 * summary in the same currency. Outstanding commitments exclude recorded spend.
 * Uses the existing planner's two-decimal precision, not payment minor units.
 */
export function buildBudgetGuard(record, spending) {
  const envelope = buildBudgetEnvelope(record);
  const input = spendingSchema.parse(spending);
  // Never combine amounts from different currencies without a reconciled conversion.
  if (input.currencyCode !== envelope.currencyCode) {
    throw new TypeError('Spending currency must match the budget currency.');
  }

  const total = toCents(envelope.totalBudget);
  const spendable = toCents(envelope.spendableBudget);
  const recorded = toCents(input.recordedSpend);
  const committed = toCents(input.outstandingCommittedCost);
  // Recorded expenses and outstanding commitments are disjoint inputs to this total.
  const allocated = recorded + committed;
  if (allocated > MAX_CENTS) throw new RangeError('Combined spending exceeds planning range.');

  const remaining = nonNegative(spendable - allocated);
  const reserveAtRisk = nonNegative(allocated - spendable);
  // Actual spending breaches are separate from risks introduced by unpaid commitments.
  const reserveUsed = nonNegative(recorded - spendable);
  // Prioritize actual overspending before projected risk and exhausted allowance.
  let status = 'WITHIN_PROTECTED_BUDGET';
  if (recorded > total) status = 'TOTAL_BUDGET_EXCEEDED';
  else if (recorded > spendable) status = 'RESERVE_BREACHED';
  else if (allocated > total) status = 'TOTAL_BUDGET_AT_RISK';
  else if (allocated > spendable) status = 'RESERVE_AT_RISK';
  else if (remaining === 0n) status = 'NO_UNALLOCATED_BUDGET';

  // Round down to whole cents per day; no remaining days means no daily estimate.
  const dailyAllowance =
    input.remainingDays === 0 ? null : formatCents(remaining / BigInt(input.remainingDays));

  return {
    policyKey: 'attravoya-budget-guard-v1',
    currencyCode: envelope.currencyCode,
    status,
    totalBudget: envelope.totalBudget,
    protectedReserve: envelope.safetyReserve.amount,
    spendableBudget: envelope.spendableBudget,
    recordedSpend: input.recordedSpend,
    outstandingCommittedCost: input.outstandingCommittedCost,
    allocatedTotal: formatCents(allocated),
    remainingSpendable: formatCents(remaining),
    recordedAboveSpendable: formatCents(reserveUsed),
    allocatedAboveSpendable: formatCents(reserveAtRisk),
    recordedAboveTotal: formatCents(nonNegative(recorded - total)),
    allocatedAboveTotal: formatCents(nonNegative(allocated - total)),
    remainingDays: input.remainingDays,
    dailyUnallocatedAllowance: dailyAllowance,
    // These calculations do not establish current supplier prices or complete trip cost.
    provenance: {
      basis: 'RECORDED_SPEND_AND_OUTSTANDING_COMMITMENTS',
      forecast: false,
      livePricesUsed: false,
      completeTripCostVerified: false,
    },
  };
}
