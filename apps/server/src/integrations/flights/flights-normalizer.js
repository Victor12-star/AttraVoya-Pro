// Accept three-letter uppercase airport and currency codes at the provider boundary.
const AIRPORT = /^[A-Z]{3}$/;
const CURRENCY = /^[A-Z]{3}$/;
// Require a bounded positive decimal string instead of trusting arbitrary provider price data.
function validAmount(value) {
  if (typeof value !== 'string' || value.length > 14) return false;
  const parts = value.split('.');
  return (
    parts.length <= 2 &&
    /^[0-9]{1,10}$/.test(parts[0]) &&
    (parts.length === 1 || /^[0-9]{1,3}$/.test(parts[1])) &&
    Number(value) > 0
  );
}

// Validate airport codes, carrier name and timestamps before projecting a flight segment.
function normalizeSegment(segment) {
  const origin = segment?.origin?.iata_code;
  const destination = segment?.destination?.iata_code;
  const carrier = segment?.operating_carrier?.name;
  if (
    typeof origin !== 'string' ||
    !AIRPORT.test(origin) ||
    typeof destination !== 'string' ||
    !AIRPORT.test(destination) ||
    typeof carrier !== 'string' ||
    !carrier.trim() ||
    carrier.length > 200 ||
    typeof segment.departing_at !== 'string' ||
    typeof segment.arriving_at !== 'string' ||
    !Number.isFinite(Date.parse(segment.departing_at)) ||
    !Number.isFinite(Date.parse(segment.arriving_at))
  ) {
    return null;
  }
  return {
    origin,
    destination,
    operatingCarrier: carrier,
    departingAt: segment.departing_at,
    arrivingAt: segment.arriving_at,
  };
}

/** Normalize test offers only. No booking or production price claims are made. */
export function normalizeSandboxOffer(offer, expectedSlices, now = Date.now()) {
  if (
    offer?.live_mode !== false ||
    typeof offer.id !== 'string' ||
    !/^off_[A-Za-z0-9]{1,100}$/.test(offer.id) ||
    !validAmount(offer.total_amount) ||
    typeof offer.total_currency !== 'string' ||
    !CURRENCY.test(offer.total_currency) ||
    typeof offer.expires_at !== 'string' ||
    !Number.isFinite(Date.parse(offer.expires_at)) ||
    Date.parse(offer.expires_at) <= now ||
    !Array.isArray(offer.slices) ||
    offer.slices.length !== expectedSlices.length
  ) {
    return null;
  }

  // Match every flight leg to the requested endpoints and departure date.
  const slices = [];
  for (const [index, slice] of offer.slices.entries()) {
    if (!Array.isArray(slice?.segments) || !slice.segments.length || slice.segments.length > 8) {
      return null;
    }
    // Reject the whole offer if any segment is invalid or connections are discontinuous.
    const segments = slice.segments.map(normalizeSegment);
    if (segments.some((segment) => segment === null)) return null;
    const expected = expectedSlices[index];
    const first = segments[0];
    const last = segments[segments.length - 1];
    if (
      first.origin !== expected.origin ||
      last.destination !== expected.destination ||
      first.departingAt.slice(0, 10) !== expected.departure_date ||
      segments.some((segment, i) => i > 0 && segments[i - 1].destination !== segment.origin)
    ) {
      return null;
    }
    slices.push({ segments });
  }
  // Return the normalized test offer without asserting live inventory or booking eligibility.
  return {
    provider: 'duffel',
    mode: 'TEST',
    bookable: false,
    offerId: offer.id,
    totalAmount: offer.total_amount,
    currency: offer.total_currency,
    expiresAt: offer.expires_at,
    slices,
  };
}
