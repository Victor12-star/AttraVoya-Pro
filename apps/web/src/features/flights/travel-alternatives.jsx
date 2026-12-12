import { parseSandboxFlightReview } from './flight-sandbox-review-contract.js';
import { parseSandboxStayReview } from './stay-quote-review-contract.js';

function cents(value) {
  return typeof value === 'string' && /^[0-9]{1,14}\.[0-9]{2}$/.test(value)
    ? BigInt(value.replace('.', ''))
    : null;
}
function amount(value) {
  return `${value / 100n}.${String(value % 100n).padStart(2, '0')}`;
}
function sameSearch(a, b) {
  return (
    typeof a?.comparisonGroup === 'string' &&
    /^[A-Za-z0-9_-]{43}$/.test(a.comparisonGroup) &&
    a.comparisonGroup === b?.comparisonGroup
  );
}
function itinerary(slices) {
  return JSON.stringify(
    slices.map(({ segments }) => [
      segments[0].origin,
      segments.at(-1).destination,
      segments[0].departingAt.slice(0, 10),
      segments.at(-1).arrivingAt.slice(0, 10),
    ]),
  );
}
function cheaper(items, current, read) {
  const base = cents(current);
  if (!Array.isArray(items) || items.length > 20 || base === null) return [];
  const rows = new Map();
  for (const item of items) {
    const row = read(item);
    const cost = cents(row?.totalAmount);
    if (!row || cost === null || cost >= base) continue;
    const old = rows.get(row.label);
    if (!old || cost < old.cost) rows.set(row.label, { ...row, cost, saving: amount(base - cost) });
  }
  return [...rows.values()]
    .sort((a, b) => (a.cost < b.cost ? -1 : a.cost > b.cost ? 1 : 0))
    .slice(0, 3);
}

export function TravelAlternatives({ alternatives, flight, stay, now, budget, sv, onChoose }) {
  if (!alternatives || !['GBP', 'USD', 'EUR', 'SEK'].includes(flight.currency)) return null;
  const flights = cheaper(alternatives.flights, flight.totalAmount, (item) => {
    if (
      !sameSearch(flight, item?.response) ||
      !Number.isInteger(flight.passengerCount) ||
      item.response.passengerCount !== flight.passengerCount
    ) {
      return null;
    }
    const candidate = parseSandboxFlightReview(item.response, item.selected, now);
    if (
      !candidate ||
      candidate.reviewReference === flight.reviewReference ||
      candidate.currency !== flight.currency ||
      itinerary(candidate.slices) !== itinerary(flight.slices)
    ) {
      return null;
    }
    const label = candidate.slices
      .map(({ segments }) =>
        segments
          .map((seg) =>
            [seg.operatingCarrier, seg.origin, '→', seg.destination, seg.departingAt].join(' '),
          )
          .join(', '),
      )
      .join(' / ');
    return { label, item, totalAmount: candidate.totalAmount };
  });
  const stays = cheaper(alternatives.stays, stay?.response?.totalAmount, (item) => {
    const original = stay.response;
    if (!sameSearch(original, item?.response) || item.reviewReference !== flight.reviewReference) {
      return null;
    }
    const candidate = parseSandboxStayReview(item.response, item.selected, now);
    if (!candidate) return null;
    const { quote, selection } = candidate;
    if (
      quote.currency !== flight.currency ||
      quote.checkIn !== original.checkIn ||
      quote.checkOut !== original.checkOut ||
      quote.rooms !== original.rooms ||
      item.response.propertyName !== selection.propertyName ||
      item.response.roomName !== selection.roomName ||
      original.propertyName !== stay.selected.propertyName ||
      original.roomName !== stay.selected.roomName ||
      (selection.propertyName === original.propertyName && selection.roomName === original.roomName)
    ) {
      return null;
    }
    return {
      item,
      label: [selection.propertyName, selection.roomName].join(' · '),
      totalAmount: quote.totalAmount,
    };
  });
  if (!flights.length && !stays.length) return null;
  const limit =
    budget?.basis === 'RECORDED_SPEND_PLUS_TEST_FLIGHT' && budget.stayAllowance
      ? cents(budget.remainingSpendable)
      : null;
  function list(rows, hotel) {
    return (
      <ul>
        {rows.map((row) => (
          <li key={row.label}>
            {row.label} · {row.totalAmount} {flight.currency} ·{' '}
            {sv ? 'Prisskillnad' : 'Price difference'} {row.saving} {flight.currency}
            {hotel && limit !== null && row.cost <= limit && (
              <strong>
                {' '}
                {sv
                  ? 'Ryms i återstående budget före tillägg'
                  : 'Fits remaining budget before extras'}
              </strong>
            )}
            {typeof onChoose === 'function' && (
              <button type="button" onClick={() => onChoose(hotel ? 'stay' : 'flight', row.item)}>
                {hotel ? (sv ? 'Välj boende' : 'Choose stay') : sv ? 'Välj flyg' : 'Choose flight'}{' '}
                · {row.label}
              </button>
            )}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <section>
      {flights.length > 0 && (
        <>
          <h3>{sv ? 'Lägre flygpriser utan extra bagage' : 'Lower fares excluding extra bags'}</h3>
          {list(flights, false)}
        </>
      )}
      {stays.length > 0 && (
        <>
          <h3>
            {sv ? 'Billigare boenden för samma datum' : 'Lower stay quotes for the same dates'}
          </h3>
          {list(stays, true)}
        </>
      )}
      <p>
        {sv
          ? 'Jämför villkor och avgifter. Ditt val har inte ändrats.'
          : 'Compare conditions and fees. Your selection is unchanged.'}
      </p>
    </section>
  );
}
