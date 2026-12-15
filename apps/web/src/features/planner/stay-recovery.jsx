'use client';

import { useId, useState } from 'react';

/**
 * Rank only valid, cheaper user-entered totals from the current search.
 * A lower entered price is not proof of availability or equivalent room conditions.
 * @param {{stay: {key: string, name: string}, total: bigint}[]} priced
 * @param {string} selectedKey
 * @param {bigint} target
 */
export function recoveryOptions(priced, selectedKey, target) {
  const valid = priced.filter((row) => typeof row.total === 'bigint' && row.total > 0n);
  const selected = valid.find((row) => row.stay.key === selectedKey);
  if (!selected || selected.total <= target) return null;
  const alternatives = valid
    .filter((row) => row.stay.key !== selectedKey && row.total < selected.total)
    .sort((a, b) => (a.total < b.total ? -1 : a.total > b.total ? 1 : 0))
    .map((row) => ({
      ...row,
      savings: selected.total - row.total,
      withinTarget: row.total <= target,
    }));
  return { selected, excess: selected.total - target, alternatives };
}

const COPY = {
  en: {
    intro: 'Compare your entered prices to reduce your accommodation cost.',
    select: 'Choose a stay above the budget target',
    choose: 'Choose a property',
    reduction: 'Reduction needed',
    saving: 'Potential saving',
    within: 'Within accommodation target',
    above: 'Still above accommodation target',
    empty: 'No lower entered prices. Check more properties and their charges.',
    notice:
      'Confirm the same dates, guests, rooms, family needs and conditions. Availability is not verified and no stay is replaced automatically.',
  },
  sv: {
    intro: 'Jämför dina angivna priser för att minska boendekostnaden.',
    select: 'Välj boende över budgetmålet',
    choose: 'Välj boende',
    reduction: 'Behöver minska kostnaden med',
    saving: 'Möjlig besparing',
    within: 'Inom boendemålet',
    above: 'Fortfarande över boendemålet',
    empty: 'Inga billigare angivna priser. Kontrollera fler boenden och avgifter.',
    notice:
      'Kontrollera samma datum, gäster, rum, familjebehov och villkor. Ingen tillgänglighet har bekräftats och inget boende byts automatiskt.',
  },
  ar: {
    intro: 'قارن الأسعار التي أدخلتها لتقليل تكلفة الإقامة.',
    select: 'اختر مكان إقامة يتجاوز الميزانية المستهدفة',
    choose: 'اختر مكان إقامة',
    reduction: 'التخفيض المطلوب',
    saving: 'التوفير المحتمل',
    within: 'ضمن ميزانية الإقامة',
    above: 'لا يزال يتجاوز ميزانية الإقامة',
    empty: 'لا توجد أسعار مدخلة أقل. تحقق من أماكن إقامة أخرى ورسومها.',
    notice:
      'تحقق من تطابق التواريخ والنزلاء والغرف واحتياجات العائلة والشروط. لم يتم التحقق من التوفر ولا يتم استبدال مكان الإقامة تلقائيًا.',
  },
};

export function StayRecovery({ priced, target, money, sv, locale = sv ? 'sv' : 'en' }) {
  const copy = COPY[locale] ?? COPY.en;
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState('');
  const panelId = useId();
  const overBudget = priced.filter((row) => row.total > target);
  const selectedKey = overBudget.some((row) => row.stay.key === key) ? key : '';
  const recovery = recoveryOptions(priced, selectedKey, target);
  if (!overBudget.length) return null;

  function savingText(savings, withinTarget) {
    const status = withinTarget ? copy.within : copy.above;
    return `${copy.saving}: ${money(savings)} · ${status}`;
  }

  return (
    <section aria-label="Stay Recovery">
      <button
        type="button"
        className="button button--secondary"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        Stay Recovery
      </button>
      {open ? (
        <div id={panelId}>
          <p>{copy.intro}</p>
          <label>
            {copy.select}
            <select value={selectedKey} onChange={(event) => setKey(event.target.value)}>
              <option value="">{copy.choose}</option>
              {overBudget.map(({ stay }) => (
                <option key={stay.key} value={stay.key}>
                  {stay.name}
                </option>
              ))}
            </select>
          </label>
          {recovery ? (
            <div aria-live="polite">
              <p>
                {copy.reduction}:{' '}
                <strong>{money(recovery.excess)}</strong>
              </p>
              {recovery.alternatives.length ? (
                <ul>
                  {recovery.alternatives.map(({ stay, total, savings, withinTarget }) => (
                    <li key={stay.key}>
                      <strong>{stay.name}</strong> · {money(total)}
                      <p>{savingText(savings, withinTarget)}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{copy.empty}</p>
              )}
              <p>{copy.notice}</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
