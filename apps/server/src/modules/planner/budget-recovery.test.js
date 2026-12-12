import { describe, expect, it } from 'vitest';

import { buildBudgetRecovery } from './budget-recovery.js';

function entry(id, min, max, currency = 'SEK') {
  return {
    destinationId: id,
    comparisonKey: 'fixture-same-party-and-dates',
    searchContext: {
      budget: {
        currencyCode: currency,
        totalBudget: '1000.00',
        spendableBudget: '900.00',
        safetyReserve: {
          amount: '100.00',
          percentOfTotal: '10.00',
          basis: 'USER_INPUT_DERIVED',
        },
      },
    },
    evidence: {
      status: 'COMPLETE_EVIDENCE',
      missingCategories: [],
      required: [
        {
          category: 'ACCOMMODATION',
          status: 'COLLECTED',
          targetBasis: 'PLANNING_TARGET',
          targetAmount: '900.00',
        },
      ],
      collected: [
        {
          category: 'ACCOMMODATION',
          amountScope: 'PLANNER_CATEGORY_TOTAL',
          amountMin: min,
          amountMax: max,
          currencyCode: currency,
          pricingBasis: 'VERIFIED_PRICE',
          confidence: 'HIGH',
          sourceProvider: 'fixture',
          sourceExternalId: 'fixture-rate',
          sourceFetchedAt: '2020-01-01T00:00:00Z',
          verifiedMarketEvidence: true,
        },
      ],
    },
    evaluation: { evidenceReady: true },
  };
}

describe('verified budget recovery', () => {
  it('distinguishes overlapping ranges from non-overlapping reductions', () => {
    const baseline = entry('original', '950.00', '1200.00');
    const result = buildBudgetRecovery(baseline, [
      entry('overlap', '850.00', '1100.00'),
      entry('fits', '700.00', '900.00'),
    ]);
    expect(result).toMatchObject({
      status: 'ALTERNATIVES_FOUND',
      reductionNeeded: '300.00',
      protectedBudget: '900.00',
      availabilityConfirmed: false,
      bookable: false,
      options: [
        {
          destinationId: 'fits',
          upperBoundReduction: '300.00',
          nonOverlappingRangeReduction: '50.00',
          remainingUpperBoundShortfall: '0.00',
          fitsProtectedBudget: true,
        },
        {
          destinationId: 'overlap',
          upperBoundReduction: '100.00',
          nonOverlappingRangeReduction: '0.00',
          remainingUpperBoundShortfall: '200.00',
          fitsProtectedBudget: false,
        },
      ],
    });
  });

  it('does not recommend a cheaper plan when the baseline already fits', () => {
    expect(
      buildBudgetRecovery(entry('original', '700.00', '900.00'), [
        entry('cheaper', '400.00', '500.00'),
      ]),
    ).toMatchObject({ status: 'NO_RECOVERY_NEEDED', options: [] });
  });

  it('requires complete baseline evidence and rejects forged evaluated totals', () => {
    const baseline = entry('original', '950.00', '1200.00');
    baseline.evidence.collected[0].verifiedMarketEvidence = false;
    expect(buildBudgetRecovery(baseline, [])).toMatchObject({
      status: 'INSUFFICIENT_BASELINE_EVIDENCE',
      options: [],
    });
  });

  it('excludes duplicate, incompatible, incomplete and more expensive options', () => {
    const baseline = entry('original', '950.00', '1200.00');
    const missing = entry('missing', '500.00', '600.00');
    missing.evidence.collected = [];
    const result = buildBudgetRecovery(baseline, [
      entry('duplicate', '400.00', '500.00'),
      entry('duplicate', '100.00', '200.00'),
      entry('currency', '400.00', '500.00', 'EUR'),
      { ...entry('dates', '400.00', '500.00'), comparisonKey: 'different-dates' },
      missing,
      entry('expensive', '800.00', '1300.00'),
      entry('original', '400.00', '500.00'),
    ]);
    expect(result).toMatchObject({ status: 'NO_VERIFIED_ALTERNATIVE', options: [] });
  });

  it('rejects unbounded alternative lists', () => {
    expect(() => buildBudgetRecovery(null, Array(21).fill(null))).toThrow(TypeError);
  });
});
