'use client';

import { useId, useState } from 'react';
import { ReceiptText } from 'lucide-react';
import { CURRENCY_CODES } from '@attravoya/localization';

import { calculateStayCost, stayCostBudgetTotal, STAY_CHARGES } from './true-stay-cost.js';
import styles from './true-stay-cost.module.css';
import { ARABIC_LABELS, COPY } from './true-stay-cost-copy.js';

// Keep mandatory charge labels distinct from deposits and payment timing.
const LABELS = {
  base: ['Base price for the entire stay', 'Grundpris för hela vistelsen'],
  tax: ['Taxes excluding city tax', 'Skatter utöver stadsskatt'],
  cityTax: ['City tax', 'Stadsskatt'],
  cleaning: ['Cleaning fees', 'Städavgifter'],
  resort: ['Resort fees', 'Resortavgifter'],
  extraGuests: ['Additional guest charges', 'Avgifter för extra gäster'],
  breakfast: ['Breakfast charges', 'Frukostavgifter'],
  other: ['Other mandatory charges', 'Övriga obligatoriska avgifter'],
  deposit: ['Refundable deposit (separate)', 'Återbetalningsbar deposition (separat)'],
  dueAtProperty: ['Part of total payable at property', 'Del av totalpriset som betalas på boendet'],
};

// Collect a user-entered estimate, not live supplier rates or a payment authorization.
export function TrueStayCost({
  locale = 'en',
  fixedCurrency = '',
  onApply = /** @type {((value: string) => void)|undefined} */ (undefined),
}) {
  const sv = locale === 'sv';
  const copy = COPY[locale] ?? COPY.en;
  const titleId = useId();
  // Planner integrations can lock the currency; standalone estimates require a selection.
  const [selectedCurrency, setCurrency] = useState('');
  const currency = fixedCurrency || selectedCurrency;
  const [confirmed, setConfirmed] = useState(false);
  const [entries, setEntries] = useState(/** @type {Record<string, string>} */ ({}));
  // The pure calculator validates all inputs and computes integer minor-unit totals.
  const result = calculateStayCost(currency, entries);
  const fields = [...STAY_CHARGES, 'deposit', 'dueAtProperty'];
  const budgetTotal = stayCostBudgetTotal(result);
  const budgetCurrencyLabel = copy.budgetCurrency;
  const confirmationLabel = copy.confirmation;

  // Convert minor units only for localized display; the calculation retains integer precision.
  /** @param {bigint} amount */
  function money(amount) {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      currencyDisplay: 'code',
    }).format(Number(amount) / 10 ** (result?.digits ?? 2));
  }

  /** @param {string} label @param {bigint|null|undefined} amount */
  function chargeText(label, amount) {
    if (amount == null) return '';
    return `${label}: ${money(amount)}`;
  }

  const depositText = chargeText(copy.deposit, result?.deposit);
  const dueText = chargeText(copy.due, result?.due);

  return (
    <section className={styles.panel} aria-labelledby={titleId}>
      <h3 id={titleId}>
        <ReceiptText size={20} aria-hidden="true" />
        True Stay Cost
      </h3>
      <p>{copy.intro}</p>
      {fixedCurrency ? (
        <p>{`${budgetCurrencyLabel}: ${fixedCurrency}`}</p>
      ) : (
        <label className={styles.field}>
          {copy.currency}
          <select
            value={currency}
            onChange={(event) => {
              // Never silently relabel entered amounts when switching currency.
              setCurrency(event.target.value);
              setEntries({});
            }}
          >
            <option value="">{copy.chooseCurrency}</option>
            {CURRENCY_CODES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </label>
      )}
      <p>{copy.instructions}</p>
      <div className={styles.fields}>
        {fields.map((key) => (
          <label className={styles.field} key={key}>
            {locale === 'ar' ? ARABIC_LABELS[key] : LABELS[key][sv ? 1 : 0]}
            <input
              type="text"
              inputMode="decimal"
              maxLength={14}
              autoComplete="off"
              disabled={!currency}
              aria-invalid={result?.invalid.includes(key) || undefined}
              value={entries[key] ?? ''}
              onChange={(event) => {
                setEntries((current) => ({ ...current, [key]: event.target.value }));
                setConfirmed(false);
              }}
            />
          </label>
        ))}
      </div>
      {/* Present invalid, incomplete and inconsistent estimates separately from complete totals. */}
      <div className={styles.summary} role="status" aria-live="polite">
        {result?.invalid.length ? <p>{copy.invalid}</p> : null}
        {result?.inconsistent ? <p>{copy.inconsistent}</p> : null}
        {result?.subtotal != null ? (
          <>
            <span>{result.complete ? copy.total : copy.subtotal}</span>
            <strong>{money(result.subtotal)}</strong>
            {!result.complete && !result.inconsistent ? <p>{copy.unknown}</p> : null}
            {depositText ? <p>{depositText}</p> : null}
            {dueText ? <p>{dueText}</p> : null}
          </>
        ) : null}
      </div>
      {/* Only transfer an exactly representable total after explicit customer confirmation. */}
      {onApply && fixedCurrency ? (
        <>
          <label>
            <input
              type="checkbox"
              checked={confirmed}
              disabled={!budgetTotal}
              onChange={(event) => setConfirmed(event.target.checked)}
            />{' '}
            {confirmationLabel}
          </label>
          {result?.complete && !budgetTotal ? <p>{copy.transfer}</p> : null}
          <button
            className="button button--secondary"
            type="button"
            disabled={!budgetTotal || !confirmed}
            onClick={() => {
              if (budgetTotal && confirmed) onApply(budgetTotal);
            }}
          >
            {copy.apply}
          </button>
        </>
      ) : null}
      <p>{copy.note}</p>
    </section>
  );
}
