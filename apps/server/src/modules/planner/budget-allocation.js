const POLICY_KEY = 'attravoya-budget-envelope-v1';

// Permit only unsigned decimal notation, not exponent notation or grouping separators.
function isNonNegativeDecimal(value) {
  if (!value) return false;

  let decimalPointSeen = false;
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (character === '.') {
      if (decimalPointSeen || index === 0 || index === value.length - 1) return false;
      decimalPointSeen = true;
      continue;
    }

    const codePoint = value.charCodeAt(index);
    if (codePoint < 48 || codePoint > 57) return false;
  }

  return true;
}

function decimalToScaledInteger(value, scaleDigits, label) {
  if (typeof value !== 'string' && (typeof value !== 'number' || !Number.isFinite(value))) {
    throw new TypeError(`${label} must be a non-negative decimal value.`);
  }
  const normalized = String(value ?? '').trim();
  if (normalized.length > 64 || !isNonNegativeDecimal(normalized)) {
    throw new TypeError(`${label} must be a non-negative decimal value.`);
  }

  const [whole, fraction = ''] = normalized.split('.');
  // Reject excess precision rather than silently accepting a different input amount.
  if (fraction.length > scaleDigits) {
    throw new TypeError(`${label} cannot have more than ${scaleDigits} decimal places.`);
  }
  const scale = 10n ** BigInt(scaleDigits);
  const paddedFraction = `${fraction}${'0'.repeat(scaleDigits)}`.slice(0, scaleDigits);
  let scaled = BigInt(whole) * scale + BigInt(paddedFraction || '0');
  const roundingDigit = fraction.charAt(scaleDigits);
  if (roundingDigit && Number(roundingDigit) >= 5) scaled += 1n;

  // Keep the scaled integer exactly representable when converting back to a number.
  if (scaled > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError(`${label} is outside the supported planning range.`);
  }
  return Number(scaled);
}

function formatScaledInteger(value, scaleDigits) {
  const scale = 10 ** scaleDigits;
  const whole = Math.floor(value / scale);
  const fraction = String(value % scale).padStart(scaleDigits, '0');
  return `${whole}.${fraction}`;
}

function buildTargets({ spendableCents, hasChildren }) {
  // Families split the activity allocation without increasing the overall budget weight.
  const activitiesPercent = hasChildren ? 7 : 10;
  const childrenActivitiesPercent = hasChildren ? 3 : 0;

  // These weights are a transparent product-planning heuristic, not market data.
  // They divide only the traveller's own spendable budget so later provider-backed
  // recommendation work has explicit category targets without inventing prices.
  /** @type {{category: string, weightPercent: number}[]} */
  const weights = [
    { category: 'FLIGHTS', weightPercent: 30 },
    { category: 'ACCOMMODATION', weightPercent: 32 },
    { category: 'FOOD', weightPercent: 15 },
    { category: 'LOCAL_TRANSPORT', weightPercent: 8 },
    { category: 'ACTIVITIES', weightPercent: activitiesPercent },
    { category: 'CHILDREN_ACTIVITIES', weightPercent: childrenActivitiesPercent },
    { category: 'AIRPORT_TRANSFER', weightPercent: 3 },
    { category: 'TRAVEL_INSURANCE', weightPercent: 2 },
  ];

  const targets = weights.map((target) => ({
    ...target,
    amountCents: Number((BigInt(spendableCents) * BigInt(target.weightPercent)) / 100n),
  }));
  const assignedCents = targets.reduce((sum, target) => sum + target.amountCents, 0);
  const roundingRemainder = spendableCents - assignedCents;

  // Put unavoidable integer-cent rounding into one stable category so the target
  // amounts always add back to the exact spendable budget.
  return targets.map((target) =>
    target.category === 'ACCOMMODATION'
      ? { ...target, amountCents: target.amountCents + roundingRemainder }
      : target,
  );
}

export function buildBudgetEnvelope(record) {
  if (!record || !Object.hasOwn(record, 'budgetCurrency')) {
    throw new TypeError('Budget currency code is invalid.');
  }
  const budgetCurrency = record.budgetCurrency;
  if (!budgetCurrency || !Object.hasOwn(budgetCurrency, 'code')) {
    throw new TypeError('Budget currency code is invalid.');
  }
  const currencyCode = budgetCurrency.code;
  if (typeof currencyCode !== 'string' || !/^[A-Z]{3}$/.test(currencyCode)) {
    throw new TypeError('Budget currency code is invalid.');
  }
  if (!Object.hasOwn(record, 'budgetAmount') || !Object.hasOwn(record, 'safetyReservePercent')) {
    throw new TypeError('Budget amount and safety reserve percent must be explicit inputs.');
  }
  const budgetAmount = record.budgetAmount;
  const safetyReservePercent = record.safetyReservePercent;
  const totalCents = decimalToScaledInteger(budgetAmount, 2, 'Budget amount');
  // Two decimal places of a percentage correspond to whole basis points.
  const reserveBasisPoints = decimalToScaledInteger(
    safetyReservePercent,
    2,
    'Safety reserve percent',
  );
  if (reserveBasisPoints > 10_000) {
    throw new RangeError('Safety reserve percent cannot exceed 100 percent.');
  }

  // Round the protected reserve to the nearest cent before distributing the remainder.
  const reserveCents = Number((BigInt(totalCents) * BigInt(reserveBasisPoints) + 5_000n) / 10_000n);
  const spendableCents = totalCents - reserveCents;
  const childrenAges = Object.hasOwn(record, 'childrenAges') ? record.childrenAges : undefined;
  const targets = buildTargets({
    spendableCents,
    hasChildren: Array.isArray(childrenAges) && childrenAges.length > 0,
  });

  return {
    requestId: record.id,
    currencyCode,
    totalBudget: formatScaledInteger(totalCents, 2),
    safetyReserve: {
      category: 'SAFETY_RESERVE',
      amount: formatScaledInteger(reserveCents, 2),
      percentOfTotal: formatScaledInteger(reserveBasisPoints, 2),
      basis: 'USER_INPUT_DERIVED',
    },
    spendableBudget: formatScaledInteger(spendableCents, 2),
    targets: targets.map(({ category, weightPercent, amountCents }) => ({
      category,
      amount: formatScaledInteger(amountCents, 2),
      percentOfSpendable: formatScaledInteger(weightPercent * 100, 2),
      basis: 'PLANNING_TARGET',
    })),
    // Clearly identify allocations as planning targets, not verified market prices.
    provenance: {
      kind: 'PLANNING_TARGET',
      policyKey: POLICY_KEY,
      policyVersion: 1,
      liveDataUsed: false,
      providerDataUsed: false,
      statement:
        "Targets divide the traveller's saved budget after their safety reserve. They are not fares, prices, quotes, availability, or destination-specific cost estimates.",
    },
  };
}
