'use client';

import { useRef, useState } from 'react';

import { parseSandboxFlightReview } from './flight-sandbox-review-contract.js';
import { matchedStay, SandboxFlightReview, useReviewClock } from './flight-sandbox-review.jsx';
import { SandboxStayPicker } from './sandbox-stay-picker.jsx';
import { parseSandboxFlights } from './travel-result-contract.js';
import { SandboxFlightResults } from './travel-sandbox-results.jsx';

// The sandbox host supplies authenticated callbacks and a non-secret session scope.
// A search or session change unmounts the previous request and its review history.
export function SandboxTravelFlow({
  search,
  sessionScope,
  now,
  locale = 'en',
  reviewFlight,
  validateDraft,
  saveItinerary = /** @type {Function|undefined} */ (undefined),
  requestStay = /** @type {Function|undefined} */ (undefined),
  stayQuery = /** @type {object|undefined} */ (undefined),
  stays = /** @type {unknown[]} */ ([]),
}) {
  const initial = parseSandboxFlights(search, now);
  if (
    !initial ||
    typeof sessionScope !== 'string' ||
    !sessionScope ||
    typeof reviewFlight !== 'function'
  ) {
    return null;
  }
  const key = JSON.stringify([
    sessionScope,
    search.offers.map((item) => item.reference ?? item.offerId),
  ]);
  return (
    <Flow
      key={key}
      search={search}
      now={now}
      locale={locale}
      reviewFlight={reviewFlight}
      validateDraft={validateDraft}
      stays={stays}
      saveItinerary={saveItinerary}
      requestStay={requestStay}
      stayQuery={stayQuery}
    />
  );
}

function Flow({
  search,
  now,
  locale,
  reviewFlight,
  validateDraft,
  stays,
  requestStay,
  stayQuery,
  saveItinerary,
}) {
  const current = useReviewClock(now);
  const sv = locale === 'sv';
  const [history, setHistory] = useState(() => new Map());
  const [active, setActive] = useState('');
  const [room, setRoom] = useState('');
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [used, setUsed] = useState(() => new Set());
  const busy = useRef(false);
  const [consumed, setConsumed] = useState(() => new Set());
  const selected = history.get(active);
  const [stayPrices, setStayPrices] = useState(/** @type {any[]} */ ([]));
  const [quoted, setQuoted] = useState(/** @type {any[]} */ ([]));
  const rooms = Array.isArray(stays)
    ? [...stays, ...quoted].filter(
        (item) => item?.reviewReference === selected?.response.reviewReference,
      )
    : [];
  function show(reference) {
    setStayPrices([]);
    setActive(reference);
    setRoom('');
    setFailed(false);
  }
  async function open(offer) {
    const reference = offer.reference;
    if (busy.current || !reference || Date.parse(offer.referenceExpiresAt) <= current) return;
    if (history.has(reference)) {
      show(reference);
      return;
    }
    if (used.has(reference)) return;
    setUsed((previous) => new Set(previous).add(reference));
    busy.current = true;
    setPending(true);
    setFailed(false);
    try {
      const response = await reviewFlight({ reference });
      if (!parseSandboxFlightReview(response, offer, current)) throw new Error('Invalid review');
      setHistory((previous) => new Map(previous).set(reference, { selected: offer, response }));
      show(reference);
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  if (!selected) {
    const disabledReferences = [...used].filter((ref) => {
      const record = history.get(ref);
      return (
        !record ||
        consumed.has(ref) ||
        !parseSandboxFlightReview(record.response, record.selected, current)
      );
    });
    return (
      <>
        {pending && <p role="status">{sv ? 'Uppdaterar pris…' : 'Refreshing fare…'}</p>}
        {failed && (
          <p role="alert">
            {sv ? 'Sök igen för ett nytt pris.' : 'Search again for a fresh fare.'}
          </p>
        )}
        <SandboxFlightResults
          response={search}
          locale={locale}
          now={current}
          onReview={open}
          pending={pending}
          disabledReferences={disabledReferences}
        />
      </>
    );
  }
  const reviewed = parseSandboxFlightReview(selected.response, selected.selected, current);
  const available = rooms.filter(
    (item) =>
      matchedStay(item, reviewed, current) &&
      item.response.propertyName === item.selected.propertyName &&
      item.response.roomName === item.selected.roomName,
  );
  function roomKey(item) {
    return JSON.stringify([
      item.response.comparisonGroup,
      item.response.propertyName,
      item.response.roomName,
      item.response.checkIn,
      item.response.checkOut,
      item.response.rooms,
      item.response.totalAmount,
      item.response.currency,
      item.response.rateExpiresAt,
      item.response.taxes,
      item.response.fees,
      item.response.deposit,
      item.response.dueAtAccommodation,
    ]);
  }
  const chosen = available.find((item) =>
    room ? roomKey(item) === room : item.selectedByTraveler === true,
  );
  const flights = [...history.values()].filter((item) => !consumed.has(item.selected.reference));
  function choose(kind, item) {
    if (kind === 'flight' && flights.includes(item)) show(item.selected.reference);
    if (kind === 'stay' && rooms.includes(item)) setRoom(roomKey(item));
  }
  async function validate(payload) {
    if (consumed.has(active) || payload.reference !== selected.response.reviewReference) {
      throw new Error('Review unavailable');
    }
    setConsumed((previous) => new Set(previous).add(active));
    return validateDraft(payload);
  }
  return (
    <>
      <button type="button" onClick={() => show('')}>
        {sv ? 'Tillbaka till flygen' : 'Back to flights'}
      </button>
      {reviewed && stayQuery && requestStay && (
        <SandboxStayPicker
          key={reviewed.reviewReference}
          review={reviewed}
          party={selected.response.party}
          query={stayQuery}
          now={current}
          sv={sv}
          request={requestStay}
          onPrices={setStayPrices}
          onQuote={(item) => {
            setQuoted((items) => [
              ...items
                .filter(
                  (previous) =>
                    Date.parse(previous.response.rateExpiresAt) > current &&
                    roomKey(previous) !== roomKey(item),
                )
                .slice(-19),
              item,
            ]);
            setRoom(roomKey(item));
          }}
        />
      )}
      {available.length > 0 && (
        <details>
          <summary>{sv ? 'Välj boende' : 'Select accommodation'}</summary>
          {available.map((item, index) => (
            <button
              type="button"
              key={index}
              aria-pressed={item === chosen}
              onClick={() => choose('stay', item)}
            >
              {item.selected.propertyName} · {item.selected.roomName} · {item.response.totalAmount}{' '}
              {item.response.currency}
            </button>
          ))}
          {chosen && (
            <button type="button" onClick={() => setRoom('none')}>
              {sv ? 'Ta bort boendet' : 'Remove stay'}
            </button>
          )}
        </details>
      )}
      <SandboxFlightReview
        {...selected}
        now={current}
        locale={locale}
        stay={chosen ?? null}
        alternatives={{ flights, stays: rooms, stayPrices }}
        saveItinerary={room && room !== 'none' && !chosen ? undefined : saveItinerary}
        onChoose={choose}
        validateDraft={typeof validateDraft === 'function' ? validate : undefined}
      />
    </>
  );
}
