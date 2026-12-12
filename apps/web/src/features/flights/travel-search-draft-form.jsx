'use client';

import { useState } from 'react';

import { parseFlightDraft, parseStayDraft } from './travel-search-draft.js';
import styles from './travel-search-draft-form.module.css';

const COPY = {
  en: {
    origin: 'Departure airport code',
    destination: 'Arrival airport code',
    departure: 'Departure date',
    returnDate: 'Return date (optional)',
    adults: 'Adults',
    children: 'Children ages (comma separated)',
    cabin: 'Cabin class',
    economy: 'Economy',
    premium_economy: 'Premium economy',
    business: 'Business',
    first: 'First class',
    city: 'Destination city',
    checkIn: 'Check-in',
    checkOut: 'Check-out',
    rooms: 'Rooms',
    check: 'Check travel details',
    valid: 'Travel details are valid. Live search is not available yet.',
    invalid: 'Check your airports or destination, dates and traveller details.',
    notice: 'This form only checks your details. No prices, availability or bookings are offered.',
    flightChildren: 'Children aged 2 to 17. Infant fares are not supported yet.',
    stayChildren: 'Children aged 0 to 17.',
  },
  sv: {
    origin: 'Avreseflygplatsens kod',
    destination: 'Ankomstflygplatsens kod',
    departure: 'Avresedatum',
    returnDate: 'Returdatum (valfritt)',
    adults: 'Vuxna',
    children: 'Barnens åldrar (kommaseparerade)',
    cabin: 'Kabinklass',
    economy: 'Ekonomi',
    premium_economy: 'Premiumekonomi',
    business: 'Business',
    first: 'Första klass',
    city: 'Destinationsstad',
    checkIn: 'Incheckning',
    checkOut: 'Utcheckning',
    rooms: 'Rum',
    check: 'Kontrollera reseuppgifter',
    valid: 'Reseuppgifterna är giltiga. Livesökning är ännu inte tillgänglig.',
    invalid: 'Kontrollera flygplatser eller destination, datum och resenärer.',
    notice: 'Formuläret kontrollerar endast uppgifter. Inga priser, rum eller bokningar erbjuds.',
    flightChildren: 'Barn mellan 2 och 17 år. Spädbarnspriser stöds ännu inte.',
    stayChildren: 'Barn mellan 0 och 17 år.',
  },
};

const CABINS = ['economy', 'premium_economy', 'business', 'first'];

/** Draft validation stays local. A sandbox host can receive a validated flight query. */
export function TravelSearchDraftForm({
  kind,
  locale = 'en',
  onFlightDraft = /** @type {Function | undefined} */ (undefined),
  now = /** @type {number|undefined} */ (undefined),
}) {
  const copy = locale === 'sv' ? COPY.sv : COPY.en;
  const flight = kind === 'flight';
  const sandbox = flight && typeof onFlightDraft === 'function';
  const [status, setStatus] = useState('');

  function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const read = (name) => String(data.get(name) ?? '');
    const values = {
      origin: read('origin'),
      destination: read('destination'),
      departure: read('departure'),
      returnDate: read('returnDate'),
      adults: read('adults'),
      children: read('children'),
      cabin: read('cabin'),
      city: read('city'),
      checkIn: read('checkIn'),
      checkOut: read('checkOut'),
      rooms: read('rooms'),
    };
    const today = new Date(now ?? Date.now()).toISOString().slice(0, 10);
    const parsed = flight ? parseFlightDraft(values, today) : parseStayDraft(values, today);
    if (sandbox && parsed) {
      onFlightDraft(parsed);
      return;
    }
    setStatus(parsed ? 'valid' : 'invalid');
  }

  return (
    <form className={styles.form} onSubmit={submit} onChange={() => setStatus('')}>
      <p className={styles.notice}>
        {sandbox
          ? locale === 'sv'
            ? 'Testresa. Ingen bokning eller betalning.'
            : 'Test trip only. No bookings or payments.'
          : copy.notice}
      </p>
      <div className={styles.grid}>
        {flight ? (
          <>
            <label>
              {copy.origin}
              <input name="origin" placeholder="ARN" maxLength={3} required />
            </label>
            <label>
              {copy.destination}
              <input name="destination" placeholder="LHR" maxLength={3} required />
            </label>
            <label>
              {copy.departure}
              <input name="departure" type="date" required />
            </label>
            <label>
              {copy.returnDate}
              <input name="returnDate" type="date" />
            </label>
          </>
        ) : (
          <>
            <label>
              {copy.city}
              <input name="city" maxLength={100} required />
            </label>
            <label>
              {copy.rooms}
              <input name="rooms" type="number" min={1} max={4} defaultValue={1} required />
            </label>
            <label>
              {copy.checkIn}
              <input name="checkIn" type="date" required />
            </label>
            <label>
              {copy.checkOut}
              <input name="checkOut" type="date" required />
            </label>
          </>
        )}
        <label>
          {copy.adults}
          <input
            name="adults"
            type="number"
            min={1}
            max={flight ? 9 : 8}
            defaultValue={1}
            required
          />
        </label>
        <label>
          {copy.children}
          <input name="children" placeholder="4, 8" maxLength={40} />
          <small>{flight ? copy.flightChildren : copy.stayChildren}</small>
        </label>
        {flight ? (
          <label>
            {copy.cabin}
            <select name="cabin" defaultValue="economy">
              {CABINS.map((cabin) => (
                <option key={cabin} value={cabin}>
                  {copy[cabin]}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <button className="button button--dark" type="submit">
        {sandbox ? (locale === 'sv' ? 'Granska resan' : 'Review trip details') : copy.check}
      </button>
      <p role="status" aria-live="polite">
        {status ? copy[status] : ''}
      </p>
    </form>
  );
}
