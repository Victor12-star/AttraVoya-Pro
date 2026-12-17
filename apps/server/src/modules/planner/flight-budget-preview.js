import { buildBudgetGuard } from './budget-guard.js';

// Require fixed two-decimal money strings before converting to exact integer cents.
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
  // Reconcile the supplier preview with its components before projecting any budget impact.
  const cost = cents(preview.previewTotal);
  if (cost !== cents(preview.fareTotal) + cents(preview.selectedBaggageTotal)) return null;
  const guard = buildBudgetGuard(context.record, context.spending);
  return project(guard, cost, preview, 'HYPOTHETICAL_TEST_FLIGHT');
}

// Preserve the saved monetary reserve exactly, including fractional cents in percentage terms.
// Recorded expenses alone cannot establish the value of outstanding commitments.
export function previewSavedTripFlight(snapshot, preview) {
  if (
    snapshot?.status !== 'RECORDED_SPEND_ONLY' ||
    snapshot.excludesFlightExpenses !== true ||
    preview?.mode !== 'TEST' ||
    preview.bookable !== false ||
    preview.availabilityGuaranteed !== false ||
    snapshot.currencyCode !== preview.currency ||
    !['GBP', 'USD', 'EUR', 'SEK'].includes(preview.currency) ||
    ![
      snapshot.totalBudget,
      snapshot.protectedReserve,
      snapshot.recordedSpend,
      preview.fareTotal,
      preview.selectedBaggageTotal,
      preview.previewTotal,
    ].every((v) => typeof v === 'string' && amount.test(v))
  ) {
    return null;
  }
  const cost = cents(preview.previewTotal);
  const spendable = cents(snapshot.totalBudget) - cents(snapshot.protectedReserve);
  if (spendable < 0n || cost !== cents(preview.fareTotal) + cents(preview.selectedBaggageTotal)) {
    return null;
  }
  // A recorded-spend snapshot is not a full-trip cost estimate or booking quote.
  const result = project(
    {
      currencyCode: snapshot.currencyCode,
      allocatedTotal: snapshot.recordedSpend,
      totalBudget: snapshot.totalBudget,
      spendableBudget: format(spendable),
    },
    cost,
    preview,
    'RECORDED_SPEND_PLUS_TEST_FLIGHT',
  );
  // Expose the reserve separately only when no accommodation expense has been recorded.
  if (!result || snapshot.hasAccommodationExpense !== false) return result;
  return { ...result, stayAllowance: { protectedReserve: snapshot.protectedReserve } };
}

function project(guard, cost, preview, basis) {
  // Use integer arithmetic to avoid floating-point rounding in monetary comparisons.
  const projected = cents(guard.allocatedTotal) + cost;
  if (projected > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  // Distinguish exceeding the spendable allowance from exceeding the entire budget.
  const room = cents(guard.spendableBudget) - projected;
  const excess = projected - cents(guard.totalBudget);
  return {
    basis,
    currency: guard.currencyCode,
    flightTotal: preview.previewTotal,
    remainingSpendable: format(room > 0n ? room : 0n),
    aboveSpendable: format(room < 0n ? -room : 0n),
    aboveTotal: format(excess > 0n ? excess : 0n),
  };
}
