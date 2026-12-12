'use client';

import { useState } from 'react';
import { z } from 'zod';

import { parseSandboxFlightReview } from './flight-sandbox-review-contract.js';
import styles from './travel-sandbox-results.module.css';

const COPY = {
  en: {
    title: 'Flight price review',
    notice: 'Test review only. No reservation or payment can be made.',
    invalid: 'This flight review is unavailable. Select a current flight again.',
    previous: 'Previously selected test fare',
    total: 'Refreshed test fare',
    changed: 'The fare has changed since selection.',
    unchanged: 'The fare has not changed.',
    optional: 'Additional baggage and other services are not included in the refreshed fare.',
    expiry: 'Review expires',
    local: 'Local times',
    unavailable: 'Availability and booking are not confirmed.',
  },
  sv: {
    title: 'Granska flygpriset',
    notice: 'Endast testgranskning. Ingen bokning eller betalning kan göras.',
    invalid: 'Flyggranskningen är inte tillgänglig. Välj ett aktuellt flyg igen.',
    previous: 'Tidigare valt testpris',
    total: 'Uppdaterat testpris',
    changed: 'Priset har ändrats sedan valet.',
    unchanged: 'Priset har inte ändrats.',
    optional: 'Extra bagage och andra tillägg ingår inte i det uppdaterade flygpriset.',
    expiry: 'Granskningen gäller till',
    local: 'Lokala tider',
    unavailable: 'Tillgänglighet och bokning är inte bekräftade.',
  },
};

/** Unmounted sandbox component; no passenger collection or checkout. */
export function SandboxFlightReview({ response, selected, now, locale = 'en', validateDraft }) {
  const copy = locale === 'sv' ? COPY.sv : COPY.en;
  const review = parseSandboxFlightReview(response, selected, now);
  if (!review) return <p role="status">{copy.invalid}</p>;

  return (
    <section className={styles.card} aria-label={copy.title}>
      <h2>{copy.title}</h2>
      <p className={styles.notice}>{copy.notice}</p>
      {review.slices.map((slice, index) => (
        <div className={styles.group} key={index}>
          {slice.segments.map((segment, position) => (
            <div className={styles.segment} key={position}>
              <h3>
                {segment.origin} → {segment.destination}
              </h3>
              <p>{segment.operatingCarrier}</p>
              <p>
                {copy.local}: {segment.departingAt} – {segment.arrivingAt}
              </p>
            </div>
          ))}
        </div>
      ))}
      <p>
        {copy.previous}: {review.previousTotalAmount} {review.currency}
      </p>
      <p className={styles.price}>
        {copy.total}:{' '}
        <strong>
          {review.totalAmount} {review.currency}
        </strong>
      </p>
      <p role="status">{review.priceChanged ? copy.changed : copy.unchanged}</p>
      <p>{copy.optional}</p>
      <Baggage
        key={review.reviewReference}
        review={review}
        passengerCount={response.passengerCount}
        options={response.baggageOptions}
        validateDraft={validateDraft}
        sv={locale === 'sv'}
      />
      <p className={styles.muted}>
        {copy.expiry}: {review.reviewReferenceExpiresAt}
      </p>
      <p>{copy.unavailable}</p>
    </section>
  );
}

const money = z.string().regex(/^[0-9]{1,14}\.[0-9]{2}$/);
const option = z.object({
  optionIndex: z.number().int(),
  unitAmount: money,
  currency: z.enum(['GBP', 'EUR', 'SEK', 'USD']),
  maximumQuantity: z.number().int().min(1).max(20),
  passengerPositions: z.array(z.number().int().min(1).max(9)).min(1).max(9),
  segmentPositions: z.array(z.number().int().positive()).min(1).max(16),
});

function price(cents) {
  return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
}

function scopes(item) {
  return item.passengerPositions.flatMap((person) =>
    item.segmentPositions.map((leg) => [person, leg].join(':')),
  );
}

function Baggage({ review, options, sv, validateDraft, passengerCount = 1 }) {
  const [status, setStatus] = useState('idle');
  const [quantities, setQuantities] = useState({});
  const parsed = z.array(option).min(1).max(200).safeParse(options);
  const legs = review.slices.flatMap((slice) => slice.segments);
  if (!parsed.success || !money.safeParse(review.totalAmount).success) return null;
  if (!Number.isInteger(passengerCount) || passengerCount < 1 || passengerCount > 9) return null;
  const covered = new Set();
  const baggageSelections = [];
  let extra = 0n;
  for (const [index, item] of parsed.data.entries()) {
    const positions = item.segmentPositions;
    if (
      item.passengerPositions.some((position) => position > passengerCount) ||
      new Set(item.passengerPositions).size !== item.passengerPositions.length ||
      item.optionIndex !== index ||
      item.currency !== review.currency ||
      positions.some((position) => position > legs.length) ||
      new Set(positions).size !== positions.length
    ) {
      return null;
    }
    const count = quantities[index] ?? 0;
    if (!count) continue;
    if (count > item.maximumQuantity || scopes(item).some((p) => covered.has(p))) return null;
    baggageSelections.push({ optionIndex: index, quantity: count });
    scopes(item).forEach((p) => covered.add(p));
    extra += BigInt(item.unitAmount.replace('.', '')) * BigInt(count);
  }
  const total = BigInt(review.totalAmount.replace('.', '')) + extra;
  if (total > 9007199254740991n) return null;

  // The host binds passenger details and authentication. Reviews are single use.
  async function checkDraft() {
    if (status !== 'idle') return;
    setStatus('checking');
    try {
      const result = await validateDraft({ reference: review.reviewReference, baggageSelections });
      const preview = result?.baggagePreview;
      const valid =
        result?.mode === 'TEST' &&
        result.bookable === false &&
        result.passengerCount === passengerCount &&
        result.validationStatus === 'DRAFT_VALIDATED' &&
        preview?.mode === 'TEST' &&
        preview.bookable === false &&
        preview.availabilityGuaranteed === false &&
        preview.currency === review.currency &&
        preview.fareTotal === review.totalAmount &&
        preview.selectedServiceCount === baggageSelections.length &&
        preview.selectedBaggageTotal === price(extra) &&
        preview.previewTotal === price(total);
      setStatus(valid ? 'verified' : 'failed');
    } catch {
      setStatus('failed');
    }
  }
  if (status === 'failed') {
    return <p role="alert">{sv ? 'Uppdatera flygpriset.' : 'Refresh the flight price.'}</p>;
  }
  return (
    <fieldset disabled={status !== 'idle'}>
      <legend>{sv ? 'Extra bagage' : 'Extra baggage'}</legend>
      {parsed.data.map((item, index) => {
        const count = quantities[index] ?? 0;
        const routes = item.segmentPositions.map((p) => {
          const leg = legs[p - 1];
          return `${p}. ${leg.origin} → ${leg.destination}`;
        });
        return (
          <label key={index} className={styles.group}>
            <span>
              {sv ? 'Resenär' : 'Passenger'} {item.passengerPositions.join(', ')}
            </span>
            <span>
              {sv ? 'Alternativ' : 'Option'} {index + 1} · {routes.join(', ')}
            </span>
            <span>
              {item.unitAmount} {item.currency} {sv ? 'per styck' : 'each'}
            </span>
            <select
              value={count}
              disabled={
                !count &&
                (baggageSelections.length >= 40 || scopes(item).some((p) => covered.has(p)))
              }
              onChange={(event) => {
                const next = Number(event.target.value);
                setQuantities((prev) => ({ ...prev, [index]: next }));
              }}
            >
              {Array.from({ length: item.maximumQuantity + 1 }, (_, n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        );
      })}
      <div aria-live="polite">
        <p>
          {sv ? 'Valt bagage' : 'Selected baggage'}: {price(extra)} {review.currency}
        </p>
        <strong>
          {sv ? 'Beräknat totalpris' : 'Estimated total'}: {price(total)} {review.currency}
        </strong>
      </div>
      {typeof validateDraft === 'function' && status === 'idle' && (
        <button type="button" onClick={checkDraft}>
          {sv ? 'Kontrollera totalpris' : 'Check total'}
        </button>
      )}
      {status === 'checking' && <p role="status">{sv ? 'Kontrollerar…' : 'Checking…'}</p>}
      {status === 'verified' && (
        <p role="status">{sv ? 'Testpriset har kontrollerats.' : 'Test total verified.'}</p>
      )}
    </fieldset>
  );
}
