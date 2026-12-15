'use client';

import { useEffect, useRef, useState } from 'react';
import { AverageCost } from './traveller-costs.jsx';
import { StayRecovery } from './stay-recovery.jsx';
import { apiClient } from '../../lib/api-client.js';
import { TrueStayCost } from '../stays/true-stay-cost.jsx';

export function parseTotal(value) {
  const amount = value.trim().replace(',', '.');
  const valid = /^\d{1,12}(?:\.\d{1,2})?$/.test(amount);
  const [whole, fraction = ''] = amount.split('.');
  return valid ? BigInt(whole + fraction.padEnd(2, '0')) : 0n;
}
export function TripEstimate({ total, otherCosts, sv, money }) {
  if (!otherCosts || total <= 0n) return null;
  const low = otherCosts.low + total;
  const high = otherCosts.high + total;
  const budget = otherCosts.spendable;
  return (
    <div>
      <strong>
        {sv ? 'Beräknad kostnad för hela resan' : 'Estimated whole trip'} · {money(low)} –{' '}
        {money(high)}
      </strong>
      <AverageCost people={otherCosts.people} low={low} high={high} money={money} sv={sv} />
      <p>
        {high <= budget
          ? sv
            ? `Minst ${money(budget - high)} kvar efter reserven.`
            : `At least ${money(budget - high)} left after the reserve.`
          : low > budget
            ? sv
              ? `Minst ${money(low - budget)} över disponibel budget.`
              : `At least ${money(low - budget)} over the spendable budget.`
            : sv
              ? `Kan överskrida disponibel budget med upp till ${money(high - budget)}.`
              : `Could exceed the spendable budget by up to ${money(high - budget)}.`}
      </p>
    </div>
  );
}

function EnteredTotal({
  stay,
  target,
  currency,
  locale,
  sv,
  money,
  value,
  setValue,
  otherCosts,
  costOpen,
  onToggleCost,
}) {
  const total = parseTotal(value);
  return (
    <li>
      <strong>{stay.name}</strong>
      <p>
        {sv ? 'Tillgänglighet ej kontrollerad' : 'Availability not checked'} ·{' '}
        {value && total > 0n
          ? sv
            ? 'Ditt pris'
            : 'Your entered price'
          : sv
            ? 'Pris saknas'
            : 'Price unknown'}
      </p>
      {stay.formattedAddress && <p>{stay.formattedAddress}</p>}
      {stay.website?.startsWith('https://') && (
        <a className="text-link" href={stay.website} target="_blank" rel="noopener noreferrer">
          {sv ? 'Boendets webbplats' : 'Property website'} ↗
        </a>
      )}
      <label style={{ display: 'grid', gap: 6, marginBlock: 12 }}>
        {sv ? 'Ditt totalpris för hela vistelsen' : 'Your total for the whole stay'} · {stay.name} (
        {currency})
        <input
          type="text"
          inputMode="decimal"
          maxLength={15}
          autoComplete="off"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          style={{
            minWidth: 0,
            padding: 12,
            border: '1px solid var(--border-strong)',
            borderRadius: 10,
            background: 'var(--surface)',
            color: 'var(--text-primary)',
          }}
        />
      </label>
      <p role="status">
        {!value
          ? ''
          : total === 0n
            ? sv
              ? 'Ange ett positivt belopp med högst två decimaler.'
              : 'Enter a positive amount with up to two decimals.'
            : total === target
              ? sv
                ? 'Exakt på budgetmålet'
                : 'Exactly on target'
              : total < target
                ? `${money(target - total)} ${sv ? 'under målet' : 'below target'}`
                : `${money(total - target)} ${sv ? 'över målet' : 'above target'}`}
      </p>
      <button
        className="button button--secondary"
        type="button"
        aria-expanded={costOpen}
        onClick={onToggleCost}
      >
        {sv ? 'Beräkna boendekostnad' : 'Calculate stay cost'}: {stay.name}
      </button>
      {costOpen ? (
        <TrueStayCost
          key={`${stay.key}:${currency}`}
          locale={locale}
          fixedCurrency={currency}
          onApply={(amount) => {
            setValue(amount);
            onToggleCost();
          }}
        />
      ) : null}
      <TripEstimate total={total} otherCosts={otherCosts} sv={sv} money={money} />
    </li>
  );
}

export function NearbyStayComparison({
  destination,
  target,
  currency,
  locale,
  money,
  otherCosts = /** @type {{low: bigint,high: bigint,spendable: bigint,people?:number|null}|undefined} */ (
    undefined
  ),
}) {
  const sv = locale === 'sv';
  const [state, setState] = useState('idle');
  const [stays, setStays] = useState(/** @type {any[]} */ ([]));
  const [costKey, setCostKey] = useState(/** @type {string|null} */ (null));
  const [entries, setEntries] = useState(/** @type {Map<string,string>} */ (new Map()));
  const priced = stays
    .map((stay) => ({ stay, total: parseTotal(entries.get(stay.key) ?? '') }))
    .filter((row) => row.total > 0n)
    .sort((a, b) => (a.total < b.total ? -1 : a.total > b.total ? 1 : 0));
  const active = useRef(/** @type {AbortController|null} */ (null));
  useEffect(() => () => active.current?.abort(), []);
  async function search() {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setState('loading');
    try {
      const response = await apiClient.searchDestinations(
        { query: destination.name, language: locale, limit: 8 },
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      const rows = /** @type {any} */ (response)?.destinations?.results;
      const matches = Array.isArray(rows)
        ? rows.filter(
            (row) =>
              typeof row?.name === 'string' &&
              row.name.trim().toLowerCase() === destination.name.trim().toLowerCase() &&
              row.countryCode === destination.country.code &&
              Number.isFinite(row.latitude) &&
              Math.abs(row.latitude) <= 90 &&
              Number.isFinite(row.longitude) &&
              Math.abs(row.longitude) <= 180,
          )
        : [];
      if (matches.length !== 1) {
        setState('unresolved');
        return;
      }
      const { requestAccommodation } = await import('../destinations/accommodation-page.jsx');
      if (controller.signal.aborted) return;
      const result = await requestAccommodation(matches[0], locale, null, controller.signal);
      if (controller.signal.aborted) return;
      setStays(result.data?.stays?.slice(0, 5) ?? []);
      setState(result.status);
    } catch {
      if (!controller.signal.aborted) setState('error');
    } finally {
      active.current = null;
    }
  }
  return (
    <div style={{ marginBlock: 18 }}>
      {state !== 'success' && (
        <button
          className="button button--dark"
          type="button"
          disabled={state === 'loading'}
          onClick={search}
        >
          {sv ? 'Hitta boenden nära' : 'Find stays near'} {destination.name}
        </button>
      )}
      {state === 'loading' && <p role="status">{sv ? 'Söker…' : 'Searching…'}</p>}
      {state === 'error' && (
        <p role="alert">
          {sv ? 'Sökningen misslyckades. Försök igen.' : 'Search failed. Please try again.'}
        </p>
      )}
      {state === 'unresolved' && (
        <p role="status">
          {sv
            ? 'Vi kunde inte identifiera orten säkert.'
            : 'We could not uniquely identify this destination.'}
        </p>
      )}
      {state === 'empty' && (
        <p role="status">
          {sv ? 'Inga boenden hittades i närheten.' : 'No nearby properties found.'}
        </p>
      )}
      {state === 'success' && (
        <>
          <p>
            {sv
              ? 'Kontrollera tillgänglighet hos boendet. Ange priset för alla rum och resenärer inklusive skatter och avgifter. Dina belopp är privata och ändrar inte den sparade resan.'
              : 'Check availability with each property. Enter the total for all rooms and travellers including taxes and fees. These are your own figures and do not change the saved trip.'}
          </p>
          {otherCosts && priced.length > 0 && (
            <p>
              {sv
                ? 'I uppskattningen ersätter ditt pris det tidigare boendebeloppet. Använd samma datum och resenärer som i din sparade resa.'
                : 'The estimate replaces the original accommodation cost with your price. Use the same dates and travellers as your saved trip.'}
            </p>
          )}
          {priced.length > 1 && (
            <div>
              <h5>{sv ? 'Dina priser, lägst först' : 'Your entered prices, lowest first'}</h5>
              <ol>
                {priced.map(({ stay, total }) => (
                  <li key={stay.key}>
                    {stay.name} · {money(total)} ·{' '}
                    {total <= target
                      ? sv
                        ? 'Inom målet'
                        : 'Within target'
                      : sv
                        ? 'Över målet'
                        : 'Exceeds target'}
                    <TripEstimate total={total} otherCosts={otherCosts} sv={sv} money={money} />
                  </li>
                ))}
              </ol>
            </div>
          )}
          <StayRecovery priced={priced} target={target} money={money} sv={sv} locale={locale} />
          <ul
            style={{
              display: 'grid',
              gap: 16,
              listStyle: 'none',
              padding: 0,
              overflowWrap: 'anywhere',
            }}
          >
            {stays.map((stay) => (
              <EnteredTotal
                key={stay.key}
                stay={stay}
                value={entries.get(stay.key) ?? ''}
                setValue={(value) =>
                  setEntries((previous) => new Map(previous).set(stay.key, value))
                }
                target={target}
                costOpen={costKey === stay.key}
                onToggleCost={() => setCostKey((key) => (key === stay.key ? null : stay.key))}
                otherCosts={priced.length > 1 ? undefined : otherCosts}
                currency={currency}
                locale={locale}
                sv={sv}
                money={money}
              />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
