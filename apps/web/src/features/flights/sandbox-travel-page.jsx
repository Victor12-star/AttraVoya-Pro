'use client';

import { useState } from 'react';
import { z } from 'zod';

import { AuthenticatedSandboxTravel } from './authenticated-sandbox-travel.jsx';
import { useReviewClock } from './flight-sandbox-review.jsx';
import { TravelSearchDraftForm } from './travel-search-draft-form.jsx';
import styles from './sandbox-travel-page.module.css';

const location = z.object({
  airport: z.string().regex(/^[A-Z]{3}$/),
  name: z.string().trim().min(1).max(100),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

// The test host provides session access and verified destinations. Never derive
// a hotel location from a user-entered airport code alone.
export function SandboxTravelPage({
  sessionScope,
  getSession,
  now,
  locale = 'en',
  destinations = /** @type {unknown[]} */ ([]),
  tripId = /** @type {string|undefined} */ (undefined),
}) {
  if (!sessionScope || typeof getSession !== 'function' || !Number.isFinite(now)) return null;
  return (
    <Trip
      key={JSON.stringify([sessionScope, tripId])}
      sessionScope={sessionScope}
      getSession={getSession}
      now={now}
      locale={locale}
      destinations={destinations}
      tripId={tripId}
    />
  );
}

function Trip({ sessionScope, getSession, now, locale, destinations, tripId }) {
  const current = useReviewClock(now);
  const sv = locale === 'sv';
  const [query, setQuery] = useState(
    /** @type {ReturnType<typeof import('./travel-search-draft.js').parseFlightDraft>} */ (null),
  );
  const [hotel, setHotel] = useState(false);
  const [rooms, setRooms] = useState(1);
  const [end, setEnd] = useState('');
  const place = location.safeParse(
    destinations.find((item) => item?.airport === query?.destination),
  );
  const guests = query ? query.adults + query.childAges.length : 0;
  const checkout = query?.returnDate || end;
  const eligible =
    place.success && guests <= 8 && (!query?.returnDate || query.returnDate > query.departureDate);
  const include = eligible && hotel;
  const valid =
    query !== null &&
    (!include ||
      (z.iso.date().safeParse(checkout).success &&
        checkout > query.departureDate &&
        Date.parse(checkout) - Date.parse(query.departureDate) <= 99 * 86400000));
  const stayQuery =
    include && place.success
      ? {
          latitude: place.data.latitude,
          longitude: place.data.longitude,
          rooms,
          checkOut: checkout,
        }
      : undefined;
  function reset() {
    setQuery(null);
    setRooms(1);
    setEnd('');
    setHotel(false);
  }
  return (
    <main className={styles.page} lang={sv ? 'sv' : 'en'}>
      <header>
        <p>{sv ? 'Testmiljö · Inga bokningar' : 'Sandbox · No reservations'}</p>
        <h1>{sv ? 'Planera din resa' : 'Plan your trip'}</h1>
      </header>
      {!query ? (
        <TravelSearchDraftForm
          kind="flight"
          locale={locale}
          now={current}
          onFlightDraft={setQuery}
        />
      ) : (
        <>
          <section className={styles.summary}>
            <h2>
              {query.origin} → {query.destination}
            </h2>
            <p>
              {query.departureDate}
              {query.returnDate && ` – ${query.returnDate}`}
            </p>
            <p>
              {sv ? 'Vuxna' : 'Adults'}: {query.adults} · {sv ? 'Barn' : 'Children'}:{' '}
              {query.childAges.length}
            </p>
            <button type="button" onClick={reset}>
              {sv ? 'Ny sökning' : 'New search'}
            </button>
          </section>
          {eligible && place.success ? (
            <section className={styles.options}>
              <label>
                <input
                  type="checkbox"
                  checked={hotel}
                  onChange={(event) => setHotel(event.target.checked)}
                />{' '}
                {sv ? 'Sök även boende i' : 'Include stays in'} {place.data.name}
              </label>
              {include && (
                <>
                  <p>
                    {sv
                      ? 'Incheckning följer flygets ankomstdatum.'
                      : 'Check-in follows the flight arrival date.'}
                  </p>
                  <label>
                    {sv ? 'Rum' : 'Rooms'}
                    <select
                      value={rooms}
                      onChange={(event) => setRooms(Number(event.target.value))}
                    >
                      {Array.from({ length: Math.min(4, query.adults) }, (_, i) => (
                        <option key={i} value={i + 1}>
                          {i + 1}
                        </option>
                      ))}
                    </select>
                  </label>
                  {!query.returnDate && (
                    <label>
                      {sv ? 'Utcheckning' : 'Check-out date'}
                      <input
                        type="date"
                        value={end}
                        onChange={(event) => setEnd(event.target.value)}
                      />
                    </label>
                  )}
                  {!valid && (
                    <p role="status">
                      {sv
                        ? 'Välj utcheckning 1–99 dagar efter avresa.'
                        : 'Choose check-out 1–99 days after departure.'}
                    </p>
                  )}
                </>
              )}
            </section>
          ) : (
            <p>
              {sv
                ? 'Endast flygsökning är tillgänglig för denna resa.'
                : 'Only flight search is available for this trip.'}
            </p>
          )}
          {valid && (
            <AuthenticatedSandboxTravel
              sessionScope={sessionScope}
              getSession={getSession}
              query={query}
              stayQuery={stayQuery}
              tripId={tripId}
              locale={locale}
              now={current}
            />
          )}
        </>
      )}
    </main>
  );
}
