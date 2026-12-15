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

export function StayRecovery({ priced, target, money, sv }) {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState('');
  const panelId = useId();
  const overBudget = priced.filter((row) => row.total > target);
  const selectedKey = overBudget.some((row) => row.stay.key === key) ? key : '';
  const recovery = recoveryOptions(priced, selectedKey, target);
  if (!overBudget.length) return null;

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
          <p>
            {sv
              ? 'Jämför dina angivna priser för att minska boendekostnaden.'
              : 'Compare your entered prices to reduce your accommodation cost.'}
          </p>
          <label>
            {sv ? 'Välj boende över budgetmålet' : 'Choose a stay above the budget target'}
            <select value={selectedKey} onChange={(event) => setKey(event.target.value)}>
              <option value="">{sv ? 'Välj boende' : 'Choose a property'}</option>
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
                {sv ? 'Behöver minska kostnaden med' : 'Reduction needed'}:{' '}
                <strong>{money(recovery.excess)}</strong>
              </p>
              {recovery.alternatives.length ? (
                <ul>
                  {recovery.alternatives.map(({ stay, total, savings, withinTarget }) => (
                    <li key={stay.key}>
                      <strong>{stay.name}</strong> · {money(total)}
                      <p>
                        {sv ? 'Möjlig besparing' : 'Potential saving'}: {money(savings)} ·{' '}
                        {withinTarget
                          ? sv
                            ? 'Inom boendemålet'
                            : 'Within accommodation target'
                          : sv
                            ? 'Fortfarande över boendemålet'
                            : 'Still above accommodation target'}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>
                  {sv
                    ? 'Inga billigare angivna priser. Kontrollera fler boenden och avgifter.'
                    : 'No lower entered prices. Check more properties and their charges.'}
                </p>
              )}
              <p>
                {sv
                  ? 'Kontrollera samma datum, gäster, rum, familjebehov och villkor. Ingen tillgänglighet har bekräftats och inget boende byts automatiskt.'
                  : 'Confirm the same dates, guests, rooms, family needs and conditions. Availability is not verified and no stay is replaced automatically.'}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
