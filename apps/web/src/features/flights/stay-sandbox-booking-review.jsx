'use client';

import { parseSandboxStayReview } from './stay-quote-review-contract.js';
import styles from './travel-sandbox-results.module.css';

const COPY = {
  en: {
    title: 'Accommodation booking review',
    notice: 'Test quotation only. No reservation or payment can be made.',
    invalid: 'This quotation cannot be reviewed. Select a current room rate again.',
    dates: 'Stay dates',
    rooms: 'Rooms',
    previous: 'Previously selected test price',
    total: 'Updated test total',
    changed: 'The price has changed since room selection.',
    unchanged: 'The quoted total has not changed.',
    charges: 'Provider charge details',
    taxes: 'Taxes',
    fees: 'Fees',
    deposit: 'Deposit',
    dueAtAccommodation: 'Due at accommodation',
    unknown: 'Not supplied',
    expiry: 'Room-rate expiry (not a booking guarantee)',
    breakdown: 'Do not add these charges to the total; their inclusion must be confirmed.',
    disabled: 'Booking and payment are unavailable.',
  },
  sv: {
    title: 'Granska boendebokning',
    notice: 'Endast testoffert. Ingen bokning eller betalning kan göras.',
    invalid: 'Offerten kan inte granskas. Välj ett aktuellt rumspris igen.',
    dates: 'Boendedatum',
    rooms: 'Rum',
    previous: 'Tidigare valt testpris',
    total: 'Uppdaterat testpris totalt',
    changed: 'Priset har ändrats sedan rumsvalet.',
    unchanged: 'Offertens totalpris har inte ändrats.',
    charges: 'Avgifter enligt leverantören',
    taxes: 'Skatter',
    fees: 'Avgifter',
    deposit: 'Deposition',
    dueAtAccommodation: 'Betalas på boendet',
    unknown: 'Ej angivet',
    expiry: 'Rumsprisets giltighetstid (ingen bokningsgaranti)',
    breakdown: 'Lägg inte avgifterna till totalpriset; det måste bekräftas vad som ingår.',
    disabled: 'Bokning och betalning är inte tillgängliga.',
  },
};

const CHARGES = /** @type {const} */ (['taxes', 'fees', 'deposit', 'dueAtAccommodation']);

/** Unmounted sandbox review. It does not collect guests, payment or booking consent. */
export function SandboxStayBookingReview({ response, selected, now, locale = 'en' }) {
  const copy = locale === 'sv' ? COPY.sv : COPY.en;
  const review = parseSandboxStayReview(response, selected, now);
  if (!review) {
    return <p role="status">{copy.invalid}</p>;
  }

  const { quote, selection } = review;
  return (
    <section className={styles.card} aria-label={copy.title}>
      <h2>{copy.title}</h2>
      <p className={styles.notice}>{copy.notice}</p>
      <h3>{selection.propertyName}</h3>
      <p>{selection.roomName}</p>
      <p>
        {copy.dates}: {quote.checkIn} – {quote.checkOut}
      </p>
      <p>
        {copy.rooms}: {quote.rooms}
      </p>
      <p>
        {copy.previous}: {selection.totalAmount} {selection.currency}
      </p>
      <p className={styles.price}>
        {copy.total}:{' '}
        <strong>
          {quote.totalAmount} {quote.currency}
        </strong>
      </p>
      <p role="status">{quote.priceChanged ? copy.changed : copy.unchanged}</p>
      <div className={styles.group}>
        <h3>{copy.charges}</h3>
        <dl className={styles.group}>
          {CHARGES.map((key) => (
            <div key={key}>
              <dt>{copy[key]}</dt>
              <dd>
                {quote[key] ? `${quote[key].amount} ${quote[key].currency}` : copy.unknown}
              </dd>
            </div>
          ))}
        </dl>
        <p className={styles.muted}>{copy.breakdown}</p>
      </div>
      <p className={styles.muted}>
        {copy.expiry}: {quote.rateExpiresAt}
      </p>
      <p>{copy.disabled}</p>
    </section>
  );
}
