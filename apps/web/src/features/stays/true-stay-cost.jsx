'use client';

import { useId, useState } from 'react';
import { ReceiptText } from 'lucide-react';
import { CURRENCY_CODES } from '@attravoya/localization';

import { calculateStayCost, stayCostBudgetTotal, STAY_CHARGES } from './true-stay-cost.js';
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

const COPY = {
  en: {
    budgetCurrency: 'Budget currency',
    confirmation: 'These amounts cover the same dates, guests and rooms as the trip.',
    intro: 'Your own cost estimate for all rooms, guests and nights. Not a live price.',
    currency: 'Currency for the entire estimate',
    chooseCurrency: 'Choose currency',
    instructions:
      'Enter only charges not already included in the base price. Enter 0 if included or not applicable. Leave unknown amounts blank. Changing currency clears all amounts.',
    invalid: 'Check amounts and currency decimal places. The base price must be positive.',
    inconsistent: 'The amount payable at the property cannot exceed the total cost.',
    total: 'Your estimated total cost',
    subtotal: 'Subtotal of entered amounts',
    unknown: 'Some charges are still unknown.',
    deposit: 'Separate refundable deposit',
    due: 'Payable at property',
    transfer: 'This amount cannot be transferred exactly to the budget.',
    apply: 'Use in budget comparison',
    note:
      'Deposits and pay-at-property amounts are not added again. Confirm all charges, conditions and availability with the supplier.',
  },
  sv: {
    budgetCurrency: 'Budgetens valuta',
    confirmation: 'Beloppen gäller samma datum, gäster och rum som resan.',
    intro: 'Din egen kostnadsuppskattning för alla rum, gäster och nätter. Inget livepris.',
    currency: 'Valuta för hela uppskattningen',
    chooseCurrency: 'Välj valuta',
    instructions:
      'Ange bara avgifter som inte redan ingår i grundpriset. Ange 0 om de ingår eller inte gäller. Lämna okända belopp tomma. Valutabyte rensar beloppen.',
    invalid: 'Kontrollera beloppen och antalet decimaler. Grundpriset måste vara positivt.',
    inconsistent: 'Beloppet som betalas på boendet kan inte vara större än hela kostnaden.',
    total: 'Din uppskattade totalkostnad',
    subtotal: 'Delsumma av angivna belopp',
    unknown: 'Avgifter saknas.',
    deposit: 'Separat deposition',
    due: 'Betalas på boendet',
    transfer: 'Beloppet kan inte överföras exakt till budgeten.',
    apply: 'Använd i budgetjämförelsen',
    note:
      'Depositioner och belopp som betalas på boendet läggs inte till igen. Kontrollera alla avgifter, villkor och tillgänglighet hos leverantören.',
  },
  ar: {
    budgetCurrency: 'عملة الميزانية',
    confirmation: 'تشمل هذه المبالغ تواريخ الرحلة والنزلاء والغرف نفسها.',
    intro: 'تقديرك الشخصي لتكلفة جميع الغرف والنزلاء والليالي. ليس سعرًا مباشرًا.',
    currency: 'عملة التقدير بالكامل',
    chooseCurrency: 'اختر العملة',
    instructions:
      'أدخل فقط الرسوم غير المشمولة في السعر الأساسي. أدخل 0 إذا كانت مشمولة أو لا تنطبق. اترك المبالغ المجهولة فارغة. يؤدي تغيير العملة إلى مسح المبالغ.',
    invalid: 'تحقق من المبالغ وعدد المنازل العشرية للعملة. يجب أن يكون السعر الأساسي موجبًا.',
    inconsistent: 'لا يمكن أن يتجاوز المبلغ المستحق في مكان الإقامة التكلفة الإجمالية.',
    total: 'التكلفة الإجمالية المقدّرة',
    subtotal: 'المجموع الفرعي للمبالغ المدخلة',
    unknown: 'لا تزال بعض الرسوم مجهولة.',
    deposit: 'مبلغ تأمين منفصل قابل للاسترداد',
    due: 'المبلغ المستحق في مكان الإقامة',
    transfer: 'لا يمكن نقل هذا المبلغ بدقة إلى الميزانية.',
    apply: 'استخدم في مقارنة الميزانية',
    note:
      'لا تُضاف مبالغ التأمين والمبالغ المستحقة في مكان الإقامة مرة أخرى. تحقق من جميع الرسوم والشروط والتوفر مع المزوّد.',
  },
};

const ARABIC_LABELS = {
  base: 'السعر الأساسي للإقامة بالكامل',
  tax: 'الضرائب باستثناء ضريبة المدينة',
  cityTax: 'ضريبة المدينة',
  cleaning: 'رسوم التنظيف',
  resort: 'رسوم المنتجع',
  extraGuests: 'رسوم النزلاء الإضافيين',
  breakfast: 'رسوم الإفطار',
  other: 'الرسوم الإلزامية الأخرى',
  deposit: 'مبلغ تأمين قابل للاسترداد (منفصل)',
  dueAtProperty: 'الجزء من الإجمالي المستحق في مكان الإقامة',
};

export function TrueStayCost({
  locale = 'en',
  fixedCurrency = '',
  onApply = /** @type {((value: string) => void)|undefined} */ (undefined),
}) {
  const sv = locale === 'sv';
  const copy = COPY[locale] ?? COPY.en;
  const titleId = useId();
  const [selectedCurrency, setCurrency] = useState('');
  const currency = fixedCurrency || selectedCurrency;
  const [confirmed, setConfirmed] = useState(false);
  const [entries, setEntries] = useState(/** @type {Record<string, string>} */ ({}));
  const result = calculateStayCost(currency, entries);
  const fields = [...STAY_CHARGES, 'deposit', 'dueAtProperty'];
  const budgetTotal = stayCostBudgetTotal(result);
  const budgetCurrencyLabel = copy.budgetCurrency;
  const confirmationLabel = copy.confirmation;

  /** @param {bigint} amount */
  function money(amount) {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      currencyDisplay: 'code',
    }).format(Number(amount) / 10 ** (result?.digits ?? 2));
  }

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
      <div className={styles.summary} role="status" aria-live="polite">
        {result?.invalid.length ? (
          <p>{copy.invalid}</p>
        ) : null}
        {result?.inconsistent ? (
          <p>{copy.inconsistent}</p>
        ) : null}
        {result?.subtotal != null ? (
          <>
            <span>{result.complete ? copy.total : copy.subtotal}</span>
            <strong>{money(result.subtotal)}</strong>
            {!result.complete && !result.inconsistent ? (
              <p>{copy.unknown}</p>
            ) : null}
            {result.deposit !== null ? (
              <p>{copy.deposit}: {money(result.deposit)}</p>
            ) : null}
            {result.due !== null ? (
              <p>{copy.due}: {money(result.due)}</p>
            ) : null}
          </>
        ) : null}
      </div>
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
          {result?.complete && !budgetTotal ? (
            <p>{copy.transfer}</p>
          ) : null}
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
