'use client';

import { useEffect, useRef, useState } from 'react';

import { parseSandboxStayReview } from './stay-quote-review-contract.js';
import { parseSandboxStays } from './travel-result-contract.js';
import styles from './travel-sandbox-results.module.css';

function currentReference(item, now) {
  return (
    item.reference && Date.parse(item.referenceExpiresAt) > now && Date.parse(item.expiresAt) > now
  );
}

export function SandboxStayPicker({
  review,
  party,
  query,
  now,
  sv,
  request,
  onQuote,
  onPrices = /** @type {Function|undefined} */ (undefined),
}) {
  const [results, setResults] = useState(/** @type {any[]} */ ([]));
  const [rates, setRates] = useState(/** @type {any[]} */ ([]));
  const [used, setUsed] = useState(() => new Set());
  const [status, setStatus] = useState('idle');
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const checkIn = review.slices[0].segments.at(-1).arrivingAt.slice(0, 10);
  const checkOut = review.slices[1]?.segments[0].departingAt.slice(0, 10) ?? query.checkOut;
  if (
    !Array.isArray(party?.childAges) ||
    !Number.isInteger(party.adults) ||
    !checkOut ||
    checkOut <= checkIn ||
    party.adults + party.childAges.length > 8
  ) {
    return null;
  }
  const rooms = query.rooms ?? 1;
  const compatible = (item) =>
    item.currency === review.currency &&
    item.checkIn === checkIn &&
    item.checkOut === checkOut &&
    item.rooms === rooms;
  const pending = status === 'loading';
  async function load(action, entry) {
    if (pending) return;
    setStatus('loading');
    onPrices?.([]);
    try {
      if (action === 'search') {
        setRates([]);
        setUsed(new Set());
        setResults([]);
        const response = await request('search', {
          latitude: query.latitude,
          longitude: query.longitude,
          checkIn,
          checkOut,
          rooms,
          adults: party.adults,
          childAges: party.childAges,
        });
        const matches =
          parseSandboxStays(response, now)?.filter(
            (item) =>
              item.priceStatus === 'SEARCH_ONLY' && compatible(item) && currentReference(item, now),
          ) ?? [];
        if (!mounted.current) return;
        setResults(matches);
        onPrices?.(matches);
        setStatus(matches.length ? 'ready' : 'empty');
        return;
      }
      if (action === 'rates') {
        setRates([]);
        const response = await request('rates', { reference: entry.reference });
        const result = parseSandboxStays(
          { provider: 'duffel', mode: 'TEST', bookable: false, results: [response] },
          now,
        )?.[0];
        if (
          !result ||
          result.priceStatus !== 'RATE_ONLY' ||
          !compatible(result) ||
          result.name !== entry.name
        ) {
          throw new Error('Invalid rates');
        }
        const choices = result.roomOptions.flatMap((room) =>
          room.rates
            .filter((rate) => rate.currency === review.currency && currentReference(rate, now))
            .map((rate) => ({
              ...rate,
              propertyName: result.name,
              roomName: room.name,
              checkIn,
              checkOut,
              rooms,
            })),
        );
        if (!mounted.current) return;
        setRates(choices);
        onPrices?.(choices);
        setStatus(choices.length ? 'ready' : 'empty');
        return;
      }
      if (used.has(entry.reference)) {
        setStatus('failed');
        return;
      }
      setUsed((previous) => new Set(previous).add(entry.reference));
      const response = await request('quote', { reference: entry.reference });
      const parsed = parseSandboxStayReview(response, entry, now);
      if (
        !parsed ||
        response.propertyName !== entry.propertyName ||
        response.roomName !== entry.roomName ||
        !/^\d{1,14}\.\d{2}$/.test(response.totalAmount)
      ) {
        throw new Error('Invalid quote');
      }
      if (mounted.current) {
        onQuote({ reviewReference: review.reviewReference, response, selected: parsed.selection });
      }
      setStatus('ready');
    } catch {
      setStatus('failed');
    }
  }
  return (
    <section className={styles.card}>
      <h2>{sv ? 'Hitta boende' : 'Find accommodation'}</h2>
      <p>
        {checkIn} – {checkOut} · {sv ? 'Rum' : 'Rooms'} {rooms}
      </p>
      <button type="button" disabled={pending} onClick={() => load('search', null)}>
        {sv ? 'Sök boende' : 'Search stays'}
      </button>
      {results.some((item) => currentReference(item, now)) && (
        <p>
          {sv
            ? 'Preliminära testpriser för hela vistelsen. Tillgänglighet och tillägg är inte bekräftade.'
            : 'Preliminary test totals for the whole stay. Availability and extra charges are unconfirmed.'}
        </p>
      )}
      {results
        .filter((item) => currentReference(item, now))
        .map((item) => (
          <button
            type="button"
            key={item.reference}
            disabled={pending}
            onClick={() => load('rates', item)}
          >
            {sv ? 'Visa rum' : 'View rooms'} · {item.name} · {sv ? 'från' : 'from'}{' '}
            {item.totalAmount} {item.currency}
          </button>
        ))}
      {rates.length > 0 && (
        <p>
          {sv
            ? 'Ett uppdaterat pris visar rummet i din granskning. Ingen bokning görs.'
            : 'Getting a quote selects the room for review. No reservation is made.'}
        </p>
      )}
      {rates
        .filter((item) => currentReference(item, now))
        .map((item) => (
          <button
            type="button"
            key={item.reference}
            disabled={pending || used.has(item.reference)}
            onClick={() => load('quote', item)}
          >
            {sv ? 'Hämta aktuellt pris' : 'Get updated quote'} · {item.propertyName} ·{' '}
            {item.roomName} · {item.totalAmount} {item.currency}
          </button>
        ))}
      {pending && <p role="status">{sv ? 'Hämtar priser…' : 'Checking prices…'}</p>}
      {status === 'empty' && (
        <p role="status">{sv ? 'Inga matchande priser.' : 'No matching rates.'}</p>
      )}
      {status === 'failed' && (
        <p role="alert">{sv ? 'Sök igen för nya priser.' : 'Search again for fresh rates.'}</p>
      )}
    </section>
  );
}
