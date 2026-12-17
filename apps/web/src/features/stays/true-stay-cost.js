import { getCurrencyMetadata, isKnownCurrencyCode } from '@attravoya/localization';

// Define cost components once; refundable deposits and payment timing are tracked separately.
export const STAY_CHARGES = /** @type {const} */ ([
  'base',
  'tax',
  'cityTax',
  'cleaning',
  'resort',
  'extraGuests',
  'breakfast',
  'other',
]);

/**
 * Calculate in integer minor units to avoid floating-point rounding in totals.
 * Empty entries remain unknown; explicit zero means included or not applicable.
 * @param {unknown} value
 * @param {number} digits
 */
export function parseStayAmount(value, digits) {
  if (typeof value !== 'string' || !Number.isInteger(digits) || digits < 0 || digits > 3) {
    return null;
  }
  // Accept a decimal comma or point, then enforce the currency's permitted precision.
  const normalized = value.trim().replace(',', '.');
  if (!/^\d{1,10}(?:\.\d{1,3})?$/.test(normalized)) return null;
  const [whole, fraction = ''] = normalized.split('.');
  if (fraction.length > digits) return null;
  return BigInt(whole + fraction.padEnd(digits, '0'));
}

/**
 * This is a user-entered estimate, not a quotation. Pay-at-property amounts
 * describe payment timing and refundable deposits are separate cash holds.
 * Neither may be added to the accommodation cost again.
 * @param {string} currency
 * @param {Record<string, string>} entries
 */
export function calculateStayCost(currency, entries) {
  if (!isKnownCurrencyCode(currency)) return null;
  const digits = getCurrencyMetadata(currency)?.decimalDigits ?? 2;
  const fields = [...STAY_CHARGES, 'deposit', 'dueAtProperty'];
  // Parse each input independently so incomplete charges are distinguishable from invalid amounts.
  const values = new Map(fields.map((key) => [key, parseStayAmount(entries[key], digits)]));
  const invalid = fields.filter((key) => entries[key]?.trim() && values.get(key) === null);
  const base = values.get('base');
  if (base === 0n) invalid.push('base');
  // A subtotal may contain unknown charges and must not be presented as a complete estimate.
  const unknown = STAY_CHARGES.filter((key) => values.get(key) === null);
  const subtotal =
    base != null && base > 0n && invalid.length === 0
      ? STAY_CHARGES.reduce((sum, key) => sum + (values.get(key) ?? 0n), 0n)
      : null;
  const due = values.get('dueAtProperty') ?? null;
  const deposit = values.get('deposit') ?? null;
  // A complete estimate cannot have a pay-at-property portion greater than its total.
  const inconsistent = subtotal !== null && unknown.length === 0 && due !== null && due > subtotal;
  return {
    digits,
    invalid,
    unknown,
    subtotal,
    due,
    deposit,
    inconsistent,
    complete: subtotal !== null && unknown.length === 0 && !inconsistent,
  };
}

/**
 * The planner's existing monetary contract stores hundredths of the currency.
 * Reject estimates that cannot be represented exactly rather than round them.
 * @param {ReturnType<typeof calculateStayCost>} result
 */
export function stayCostBudgetTotal(result) {
  if (!result?.complete || result.subtotal === null) return null;
  const scale = 10n ** BigInt(result.digits);
  const numerator = result.subtotal * 100n;
  if (numerator % scale !== 0n) return null;
  const cents = numerator / scale;
  const whole = cents / 100n;
  if (whole.toString().length > 12) return null;
  return `${whole}.${String(cents % 100n).padStart(2, '0')}`;
}
