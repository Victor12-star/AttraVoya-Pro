'use client';

import { useState } from 'react';

import { parseSandboxFlights, parseSandboxStays } from './travel-result-contract.js';
import styles from './travel-sandbox-results.module.css';

const COPY = {
  en: {
    notice: 'Test results only. These are not live prices or bookable offers.',
    empty: 'No current test results.',
    invalid: 'Test results could not be verified.',
    total: 'Test total',
    expires: 'Expires',
    carrier: 'Operated by',
    departure: 'Departure (local time)',
    arrival: 'Arrival (local time)',
    property: 'Property photo',
    room: 'Room photo',
    noPhoto: 'No provider photo available.',
    rooms: 'Rooms',
    rates: 'Preliminary room rates',
    show: 'View room options',
    hide: 'Hide room options',
    noRates: 'No current room rates.',
  },
  sv: {
    notice: 'Endast testresultat. Inga livepriser eller bokningsbara erbjudanden.',
    empty: 'Inga aktuella testresultat.',
    invalid: 'Testresultaten kunde inte verifieras.',
    total: 'Testpris totalt',
    expires: 'Giltigt till',
    carrier: 'Opereras av',
    departure: 'Avresa (lokal tid)',
    arrival: 'Ankomst (lokal tid)',
    property: 'Boendebild',
    room: 'Rumsbild',
    noPhoto: 'Ingen leverantörsbild tillgänglig.',
    rooms: 'Rum',
    rates: 'Preliminära rumspriser',
    show: 'Visa rumsalternativ',
    hide: 'Dölj rumsalternativ',
    noRates: 'Inga aktuella rumspriser.',
  },
};

function flightKey(offer) {
  return 'reference' in offer ? offer.reference : offer.offerId;
}

function Price({ value, copy }) {
  return (
    <p className={styles.price}>
      {copy.total}:{' '}
      <strong>
        {value.totalAmount} {value.currency}
      </strong>
    </p>
  );
}

/** @param {{urls: string[], label: string, name: string, copy: typeof COPY.en}} props */
function Photo({ urls, label, name, copy }) {
  const [failed, setFailed] = useState(/** @type {string[]} */ ([]));
  const url = urls.find((item) => !failed.includes(item));
  if (!url) return <p className={styles.muted}>{copy.noPhoto}</p>;
  return (
    // Explicit provider allowlist in the result contract; no unrelated stock images.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={styles.photo}
      src={url}
      alt={`${label}: ${name}`}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed((current) => [...current, url])}
    />
  );
}

/** Isolated renderers. No page mounts these until the search integration is approved. */
export function SandboxFlightResults({
  response,
  locale = 'en',
  now,
  onReview = /** @type {Function | undefined} */ (undefined),
  disabledReferences = /** @type {string[]} */ ([]),
  pending = false,
}) {
  const copy = locale === 'sv' ? COPY.sv : COPY.en;
  const offers = parseSandboxFlights(response, now);
  return (
    <section className={styles.results} aria-label={copy.notice}>
      <p className={styles.notice}>{copy.notice}</p>
      {!offers ? <p role="status">{copy.invalid}</p> : null}
      {offers?.length === 0 ? <p role="status">{copy.empty}</p> : null}
      {offers?.map((offer) => (
        <article className={styles.card} key={flightKey(offer)}>
          <Price value={offer} copy={copy} />
          {offer.slices.map((slice, index) => (
            <div className={styles.group} key={index}>
              {slice.segments.map((segment, position) => (
                <div key={position} className={styles.segment}>
                  <h3>
                    {segment.origin} → {segment.destination}
                  </h3>
                  <p>
                    {copy.carrier}: {segment.operatingCarrier}
                  </p>
                  <p>
                    {copy.departure}: {segment.departingAt}
                  </p>
                  <p>
                    {copy.arrival}: {segment.arrivingAt}
                  </p>
                </div>
              ))}
            </div>
          ))}
          <p className={styles.muted}>
            {copy.expires}: {offer.expiresAt}
          </p>
          {'reference' in offer && typeof onReview === 'function' && (
            <button
              type="button"
              className="button button--dark"
              disabled={pending || disabledReferences.includes(offer.reference)}
              onClick={() => onReview(offer)}
            >
              {locale === 'sv' ? 'Granska flyg' : 'Review flight'} · {offer.totalAmount}{' '}
              {offer.currency}
            </button>
          )}
        </article>
      ))}
    </section>
  );
}

function StayCard({ stay, copy }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <article className={styles.card}>
      <Photo urls={stay.propertyPhotos} label={copy.property} name={stay.name} copy={copy} />
      <h3>{stay.name}</h3>
      <p>
        {stay.checkIn} – {stay.checkOut} · {copy.rooms}: {stay.rooms}
      </p>
      <Price value={stay} copy={copy} />
      <button
        type="button"
        className="button button--dark"
        aria-expanded={expanded}
        onClick={() => setExpanded((value) => !value)}
      >
        {expanded ? copy.hide : copy.show}
      </button>
      {expanded ? (
        <div className={styles.group}>
          <h4>{copy.rates}</h4>
          {!stay.roomOptions.length ? <p>{copy.noRates}</p> : null}
          {stay.roomOptions.map((room, index) => (
            <div className={styles.card} key={index}>
              <h4>{room.name}</h4>
              <Photo urls={room.roomPhotos} label={copy.room} name={room.name} copy={copy} />
              {room.rates.map((rate, position) => (
                <div key={position}>
                  <Price value={rate} copy={copy} />
                  <p className={styles.muted}>
                    {copy.expires}: {rate.expiresAt}
                  </p>
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </article>
  );
}

export function SandboxStayResults({ response, locale = 'en', now }) {
  const copy = locale === 'sv' ? COPY.sv : COPY.en;
  const stays = parseSandboxStays(response, now);
  return (
    <section className={styles.results} aria-label={copy.notice}>
      <p className={styles.notice}>{copy.notice}</p>
      {!stays ? <p role="status">{copy.invalid}</p> : null}
      {stays?.length === 0 ? <p role="status">{copy.empty}</p> : null}
      {stays?.map((stay, index) => (
        <StayCard key={stay.reference ?? `${stay.name}:${index}`} stay={stay} copy={copy} />
      ))}
    </section>
  );
}
