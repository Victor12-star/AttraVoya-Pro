'use client';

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
    optional: 'Additional baggage and other services are not included in this preview.',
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
    optional: 'Extra bagage och andra tillägg ingår inte i denna förhandsvisning.',
    expiry: 'Granskningen gäller till',
    local: 'Lokala tider',
    unavailable: 'Tillgänglighet och bokning är inte bekräftade.',
  },
};

/** Unmounted sandbox component; no passenger collection or checkout. */
export function SandboxFlightReview({ response, selected, now, locale = 'en' }) {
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
      <p className={styles.muted}>
        {copy.expiry}: {review.reviewReferenceExpiresAt}
      </p>
      <p>{copy.unavailable}</p>
    </section>
  );
}
