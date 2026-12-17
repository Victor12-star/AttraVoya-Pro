import { evaluateAffordabilityEvidenceGate } from './affordability-evaluation.js';

function cents(value) {
  return BigInt(value.replace('.', ''));
}

function amount(value) {
  return `${value / 100n}.${String(value % 100n).padStart(2, '0')}`;
}

function positive(value) {
  return value > 0n ? value : 0n;
}

function readCandidate(entry) {
  if (
    typeof entry?.destinationId !== 'string' ||
    !entry.destinationId ||
    entry.destinationId.length > 128 ||
    typeof entry.comparisonKey !== 'string' ||
    !entry.comparisonKey ||
    entry.comparisonKey.length > 512
  ) {
    return null;
  }

  // Re-evaluate the evidence rather than trusting a supplied affordability label.
  const gate = evaluateAffordabilityEvidenceGate(entry);
  const policy = gate?.evaluation?.evaluationPolicy;
  if (gate?.evaluation?.evidenceReady !== true || policy?.status !== 'EVALUATED') {
    return null;
  }

  // Normalize category ordering so comparisons require the same cost coverage.
  const categories = gate.evidence.required.map((item) => item.category);
  return {
    destinationId: entry.destinationId,
    comparisonKey: entry.comparisonKey,
    categories: categories.sort().join('|'),
    currencyCode: policy.currencyCode,
    spendable: cents(policy.spendableBudget),
    min: cents(policy.totalEvidenceRange.amountMin),
    max: cents(policy.totalEvidenceRange.amountMax),
  };
}

/**
 * Compare complete destination cost evidence, not individual offers.
 * The caller must establish ownership, common party/date scope and freshness
 * of the server-owned evidence before calling this isolated calculation.
 */
export function buildBudgetRecovery(baseline, alternatives) {
  if (!Array.isArray(alternatives) || alternatives.length > 20) {
    throw new TypeError('A bounded list of alternatives is required.');
  }

  const original = readCandidate(baseline);
  const blocked = {
    status: 'INSUFFICIENT_BASELINE_EVIDENCE',
    options: [],
    availabilityConfirmed: false,
    bookable: false,
  };
  if (!original) return blocked;

  // Compare the upper cost bound against the budget after protecting the reserve.
  const shortfall = positive(original.max - original.spendable);
  const result = {
    status: shortfall === 0n ? 'NO_RECOVERY_NEEDED' : 'NO_VERIFIED_ALTERNATIVE',
    currencyCode: original.currencyCode,
    protectedBudget: amount(original.spendable),
    originalUpperCost: amount(original.max),
    reductionNeeded: amount(shortfall),
    options: [],
    availabilityConfirmed: false,
    bookable: false,
  };
  if (shortfall === 0n) return result;

  // Reject duplicate destination identities rather than arbitrarily selecting one estimate.
  const counts = new Map();
  for (const entry of alternatives) {
    const id = entry?.destinationId;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  const eligible = [];
  for (const entry of alternatives) {
    if (counts.get(entry?.destinationId) !== 1) continue;
    const candidate = readCandidate(entry);
    // Only compare like-for-like scope, currency, coverage and spendable budget.
    if (
      !candidate ||
      candidate.destinationId === original.destinationId ||
      candidate.comparisonKey !== original.comparisonKey ||
      candidate.categories !== original.categories ||
      candidate.currencyCode !== original.currencyCode ||
      candidate.spendable !== original.spendable ||
      candidate.max >= original.max
    ) {
      continue;
    }

    eligible.push(candidate);
  }

  // Rank by the lowest upper cost bound, with a stable destination tie-breaker.
  eligible.sort((a, b) => {
    if (a.max !== b.max) return a.max < b.max ? -1 : 1;
    return a.destinationId.localeCompare(b.destinationId);
  });

  const options = eligible.map((candidate) => ({
    destinationId: candidate.destinationId,
    amountMin: amount(candidate.min),
    amountMax: amount(candidate.max),
    upperBoundReduction: amount(original.max - candidate.max),
    // Overlapping ranges may reduce the upper bound without establishing a definite saving.
    nonOverlappingRangeReduction: amount(positive(original.min - candidate.max)),
    remainingUpperBoundShortfall: amount(positive(candidate.max - original.spendable)),
    fitsProtectedBudget: candidate.max <= original.spendable,
  }));

  return {
    ...result,
    status: options.length > 0 ? 'ALTERNATIVES_FOUND' : result.status,
    options,
  };
}
