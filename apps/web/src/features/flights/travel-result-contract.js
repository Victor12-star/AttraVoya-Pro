import { z } from 'zod';

const mode = z.literal('TEST');
const bookable = z.literal(false);
const provider = z.literal('duffel');
const name = z.string().trim().min(1).max(200);
const currency = z.string().regex(/^[A-Z]{3}$/);
const airport = z.string().regex(/^[A-Z]{3}$/);

function isPositiveAmount(value) {
  const parts = value.split('.');
  return (
    parts.length <= 2 &&
    /^[0-9]{1,10}$/.test(parts[0]) &&
    (parts.length === 1 || /^[0-9]{1,3}$/.test(parts[1])) &&
    Number(value) > 0
  );
}

function isParseableTime(value) {
  return Number.isFinite(Date.parse(value));
}

const amount = z.string().max(14).refine(isPositiveAmount);
const expiry = z.string().max(40).refine(isParseableTime);
const localTime = z.string().max(40).refine(isParseableTime);
const segment = z.object({
  origin: airport,
  destination: airport,
  operatingCarrier: name,
  departingAt: localTime,
  arrivingAt: localTime,
});
const segments = z.array(segment).min(1).max(8);
const slice = z.object({ segments });
const reference = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const flightView = z.object({
  provider,
  mode,
  bookable,
  totalAmount: amount,
  currency,
  expiresAt: expiry,
  slices: z.array(slice).min(1).max(2),
});
const legacyFlightOffer = flightView.extend({
  offerId: z.string().regex(/^off_[A-Za-z0-9]{1,100}$/),
});
export const secureFlightOfferSchema = flightView.extend({
  reference,
  referenceExpiresAt: expiry,
});
const flightOffer = z.union([secureFlightOfferSchema, legacyFlightOffer]);
export const flightReviewSchema = flightView.extend({
  priceStatus: z.literal('REFRESHED_TEST'),
  previousTotalAmount: amount,
  priceChanged: z.boolean(),
  availabilityGuaranteed: z.literal(false),
  reviewReference: reference,
  reviewReferenceExpiresAt: expiry,
});
const flightEnvelope = z.object({
  provider,
  mode,
  bookable,
  offers: z.array(flightOffer).max(100),
});

const rate = z.object({
  reference: reference.optional(),
  referenceExpiresAt: expiry.optional(),
  totalAmount: amount,
  currency,
  expiresAt: expiry,
  priceStatus: z.literal('RATE_ONLY'),
  bookable,
});
const room = z.object({
  name,
  roomPhotos: z.array(z.string().max(2048)).max(20),
  rates: z.array(rate).max(50),
});
const stay = z.object({
  provider,
  mode,
  bookable,
  priceStatus: z.enum(['SEARCH_ONLY', 'RATE_ONLY']),
  name,
  totalAmount: amount,
  currency,
  checkIn: z.iso.date(),
  checkOut: z.iso.date(),
  rooms: z.number().int().min(1).max(4),
  expiresAt: expiry,
  propertyPhotos: z.array(z.string().max(2048)).max(20),
  roomsVerified: z.literal(false),
  reference: reference.optional(),
  referenceExpiresAt: expiry.optional(),
  roomOptions: z.array(room).max(50).optional(),
});
const stayEnvelope = z.object({
  provider,
  mode,
  bookable,
  results: z.array(stay).max(20),
});

/** Only provider-controlled HTTPS image URLs are eligible for preview. */
export function safeTravelPhoto(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (
      url.protocol !== 'https:' ||
      url.hostname !== 'assets.duffel.com' ||
      url.username ||
      url.password ||
      url.port
    ) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

function photos(values) {
  return [...new Set(values.map(safeTravelPhoto).filter(Boolean))];
}

/** Parse only isolated sandbox responses, never silently relabel live inventory. */
export function parseSandboxFlights(input, now = Date.now()) {
  const parsed = flightEnvelope.safeParse(input);
  if (!parsed.success || !Number.isFinite(now)) return null;
  const seen = new Set();
  return parsed.data.offers.filter((offer) => {
    const key = 'reference' in offer ? offer.reference : offer.offerId;
    if (Date.parse(offer.expiresAt) <= now || seen.has(key)) return false;
    if ('reference' in offer) {
      const expires = Date.parse(offer.referenceExpiresAt);
      if (expires <= now || expires > Date.parse(offer.expiresAt)) return false;
    }
    seen.add(key);
    return true;
  });
}

export function parseSandboxStays(input, now = Date.now()) {
  const parsed = stayEnvelope.safeParse(input);
  if (!parsed.success || !Number.isFinite(now)) return null;
  const results = [];
  for (const item of parsed.data.results) {
    if (Date.parse(item.expiresAt) <= now || item.checkOut <= item.checkIn) continue;
    if (item.referenceExpiresAt && Date.parse(item.referenceExpiresAt) <= now) continue;
    const roomOptions = [];
    for (const option of item.roomOptions ?? []) {
      const rates = option.rates.filter((value) => Date.parse(value.expiresAt) > now);
      if (rates.length === 0) continue;
      roomOptions.push({ ...option, roomPhotos: photos(option.roomPhotos), rates });
    }
    results.push({ ...item, propertyPhotos: photos(item.propertyPhotos), roomOptions });
  }
  return results;
}
