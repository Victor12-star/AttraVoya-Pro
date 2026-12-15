'use client';

import { useState } from 'react';
import { ReceiptText } from 'lucide-react';
import { CURRENCY_CODES } from '@attravoya/localization';

import { calculateStayCost, STAY_CHARGES } from './true-stay-cost.js';
import styles from './true-stay-cost.module.css';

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

export function TrueStayCost({ locale = 'en' }) {
  const sv = locale === 'sv';
  const [currency, setCurrency] = useState('');
  const [entries, setEntries] = useState(/** @type {Record<string, string>} */ ({}));
  const result = calculateStayCost(currency, entries);
  const fields = [...STAY_CHARGES, 'deposit', 'dueAtProperty'];

  /** @param {bigint} amount */
  function money(amount) {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      currencyDisplay: 'code',
    }).format(Number(amount) / 10 ** (result?.digits ?? 2));
  }

  return (
    <section className={styles.panel} aria-labelledby="true-stay-cost-title">
      <h3 id="true-stay-cost-title">
        <ReceiptText size={20} aria-hidden="true" />
        True Stay Cost
      </h3>
      <p>
        {sv
          ? 'Din egen kostnadsuppskattning för alla rum, gäster och nätter. Inget livepris.'
          : 'Your own cost estimate for all rooms, guests and nights. Not a live price.'}
      </p>
      <label className={styles.field}>
        {sv ? 'Valuta för hela uppskattningen' : 'Currency for the entire estimate'}
        <select
          value={currency}
          onChange={(event) => {
            // Never silently relabel entered amounts when switching currency.
            setCurrency(event.target.value);
            setEntries({});
          }}
        >
          <option value="">{sv ? 'Välj valuta' : 'Choose currency'}</option>
          {CURRENCY_CODES.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </select>
      </label>
      <p>
        {sv
          ? 'Ange bara avgifter som inte redan ingår i grundpriset. Ange 0 om de ingår eller inte gäller. Lämna okända belopp tomma. Valutabyte rensar beloppen.'
          : 'Enter only charges not already included in the base price. Enter 0 if included or not applicable. Leave unknown amounts blank. Changing currency clears all amounts.'}
      </p>
      <div className={styles.fields}>
        {fields.map((key) => (
          <label className={styles.field} key={key}>
            {LABELS[key][sv ? 1 : 0]}
            <input
              type="text"
              inputMode="decimal"
              maxLength={14}
              autoComplete="off"
              disabled={!currency}
              aria-invalid={result?.invalid.includes(key) || undefined}
              value={entries[key] ?? ''}
              onChange={(event) =>
                setEntries((current) => ({ ...current, [key]: event.target.value }))
              }
            />
          </label>
        ))}
      </div>
      <div className={styles.summary} role="status" aria-live="polite">
        {result?.invalid.length ? (
          <p>
            {sv
              ? 'Kontrollera beloppen och antalet decimaler. Grundpriset måste vara positivt.'
              : 'Check amounts and currency decimal places. The base price must be positive.'}
          </p>
        ) : null}
        {result?.inconsistent ? (
          <p>
            {sv
              ? 'Beloppet som betalas på boendet kan inte vara större än hela kostnaden.'
              : 'The amount payable at the property cannot exceed the total cost.'}
          </p>
        ) : null}
        {result?.subtotal != null ? (
          <>
            <span>
              {result.complete
                ? sv
                  ? 'Din uppskattade totalkostnad'
                  : 'Your estimated total cost'
                : sv
                  ? 'Delsumma av angivna belopp'
                  : 'Subtotal of entered amounts'}
            </span>
            <strong>{money(result.subtotal)}</strong>
            {!result.complete && !result.inconsistent ? (
              <p>{sv ? 'Avgifter saknas.' : 'Some charges are still unknown.'}</p>
            ) : null}
            {result.deposit !== null ? (
              <p>
                {sv ? 'Separat deposition' : 'Separate refundable deposit'}: {money(result.deposit)}
              </p>
            ) : null}
            {result.due !== null ? (
              <p>
                {sv ? 'Betalas på boendet' : 'Payable at property'}: {money(result.due)}
              </p>
            ) : null}
          </>
        ) : null}
      </div>
      <p>
        {sv
          ? 'Depositioner och belopp som betalas på boendet läggs inte till igen. Kontrollera alla avgifter, villkor och tillgänglighet hos leverantören.'
          : 'Deposits and pay-at-property amounts are not added again. Confirm all charges, conditions and availability with the supplier.'}
      </p>
    </section>
  );
}
