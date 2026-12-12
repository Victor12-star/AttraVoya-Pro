import { buildBudgetGuard } from './budget-guard.js';

const amount = /^[0-9]{1,14}\.[0-9]{2}$/;
function cents(value) {
  return BigInt(value.replace('.', ''));
}
function format(value) {
  return `${value / 100n}.${String(value % 100n).padStart(2, '0')}`;
}

// Only accept a server-resolved, reconciled baseline for this exact review.
// The hypothetical flight never becomes a recorded expense or a commitment.
export function previewFlightBudget(context, identity, reference, preview) {
  if (
    !identity?.userId ||
    !identity.sessionId ||
    !reference ||
    context?.userId !== identity.userId ||
    context.sessionId !== identity.sessionId ||
    context.reviewReference !== reference ||
    context.excludesReviewedFlight !== true ||
    preview?.mode !== 'TEST' ||
    preview.bookable !== false ||
    preview.availabilityGuaranteed !== false ||
    context.record?.budgetCurrency?.code !== preview.currency ||
    context.spending?.currencyCode !== preview.currency ||
    !['GBP', 'USD', 'EUR', 'SEK'].includes(preview.currency) ||
    ![preview.fareTotal, preview.selectedBaggageTotal, preview.previewTotal].every(
      (v) => typeof v === 'string' && amount.test(v),
    )
  ) {
    return null;
  }
  const cost = cents(preview.previewTotal);
  if (cost !== cents(preview.fareTotal) + cents(preview.selectedBaggageTotal)) return null;
  const guard = buildBudgetGuard(context.record, context.spending);
  const projected = cents(guard.allocatedTotal) + cost;
  if (projected > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  const room = cents(guard.spendableBudget) - projected;
  const excess = projected - cents(guard.totalBudget);
  return {
    basis: 'HYPOTHETICAL_TEST_FLIGHT',
    currency: guard.currencyCode,
    flightTotal: preview.previewTotal,
    remainingSpendable: format(room > 0n ? room : 0n),
    aboveSpendable: format(room < 0n ? -room : 0n),
    aboveTotal: format(excess > 0n ? excess : 0n),
  };
}
