import { z } from 'zod';

import { ValidationError } from '../../errors/app-error.js';

// Cap minor-unit totals at the safe integer range; accept only the supported two-decimal currencies.
const MAX_AMOUNT = 9007199254740991n;
const currency = z.enum(['GBP', 'EUR', 'SEK', 'USD']);
const money = z.string().regex(/^[0-9]{1,14}\.[0-9]{2}$/);
const serviceId = z.string().regex(/^ase_[A-Za-z0-9]{1,100}$/);
const passengerId = z.string().regex(/^pas_[A-Za-z0-9]{1,100}$/);
const segmentId = z.string().regex(/^seg_[A-Za-z0-9]{1,100}$/);

// Validate baggage inventory, quantity limits and its passenger and segment associations.
const serviceSchema = z.object({
  id: serviceId,
  type: z.literal('baggage'),
  total_amount: money,
  total_currency: currency,
  maximum_quantity: z.number().int().min(1).max(20),
  passenger_ids: z.array(passengerId).min(1).max(9),
  segment_ids: z.array(segmentId).min(1).max(16),
});

const quantity = z.number().int().min(1).max(20);
const selectionSchema = z.object({ id: serviceId, quantity }).strict();
const selectionsSchema = z.array(selectionSchema).max(40);

// Public option selections use bounded positions rather than raw supplier service identifiers.
const optionIndex = z.number().int().min(0).max(199);
const optionSelection = z.object({ optionIndex, quantity }).strict();
export const baggageOptionSelectionsSchema = z.array(optionSelection).max(40);

// Convert validated decimal strings to integer cents for exact arithmetic.
function cents(value) {
  return BigInt(value.replace('.', ''));
}

function amount(value) {
  return `${value / 100n}.${String(value % 100n).padStart(2, '0')}`;
}

function reject() {
  throw new ValidationError('Invalid baggage price preview.');
}

/**
 * Pure sandbox preview of a server-owned, freshly retrieved raw offer.
 * Caller must establish offer ownership, current passenger/segment scope,
 * response freshness and currency precision before invoking.
 * Not an order, a quote guarantee, or a customer-facing service-ID contract.
 */
export function buildBaggagePricePreview(offer, selection, now) {
  if (
    offer?.live_mode !== false ||
    !money.safeParse(offer.total_amount).success ||
    !currency.safeParse(offer.total_currency).success ||
    !Number.isFinite(now) ||
    !Number.isFinite(Date.parse(offer.expires_at)) ||
    Date.parse(offer.expires_at) <= now
  ) {
    return reject();
  }

  // Validate selected quantities and base fare before accumulating any optional charges.
  const parsed = selectionsSchema.safeParse(selection);
  if (!parsed.success) return reject();
  const base = cents(offer.total_amount);
  if (base > MAX_AMOUNT) return reject();

  const services = offer.available_services;
  // Missing inventory is different from an explicitly empty list.
  if (!Array.isArray(services) || services.length > 200) return reject();
  const passenger = z.object({ id: passengerId });
  const passengerList = z.array(passenger).min(1).max(9);
  const segment = z.object({ id: segmentId });
  const segmentList = z.array(segment).min(1).max(8);
  const slice = z.object({ segments: segmentList });
  const sliceList = z.array(slice).min(1).max(2);
  const passengers = passengerList.safeParse(offer.passengers);
  const slices = sliceList.safeParse(offer.slices);
  if (!passengers.success || !slices.success) return reject();

  // Build scope sets from the original offer and reject duplicate traveller or segment identifiers.
  const passengerIds = passengers.data.map((item) => item.id);
  const segments = slices.data.flatMap((slice) => slice.segments);
  const segmentIds = segments.map((item) => item.id);
  const passengerSet = new Set(passengerIds);
  const segmentSet = new Set(segmentIds);
  if (passengerSet.size !== passengerIds.length || segmentSet.size !== segmentIds.length) {
    return reject();
  }

  // Index only valid baggage services whose currency and scope match the current offer.
  const available = new Map();
  for (const service of services) {
    const checked = serviceSchema.safeParse(service);
    // Unsupported service types are not selectable by this preview.
    if (!checked.success) {
      if (service?.type === 'baggage') return reject();
      continue;
    }
    const item = checked.data;
    const validPassengers = item.passenger_ids.every((id) => passengerSet.has(id));
    const validSegments = item.segment_ids.every((id) => segmentSet.has(id));
    if (
      available.has(item.id) ||
      item.total_currency !== offer.total_currency ||
      cents(item.total_amount) > MAX_AMOUNT ||
      !validPassengers ||
      !validSegments ||
      new Set(item.passenger_ids).size !== item.passenger_ids.length ||
      new Set(item.segment_ids).size !== item.segment_ids.length
    ) {
      return reject();
    }
    available.set(item.id, item);
  }

  // Prevent selecting a service twice or charging overlapping traveller/segment coverage.
  let baggage = 0n;
  const seen = new Set();
  const covered = new Set();
  for (const item of parsed.data) {
    const service = available.get(item.id);
    if (!service || seen.has(item.id) || item.quantity > service.maximum_quantity) {
      return reject();
    }
    for (const passenger of service.passenger_ids) {
      for (const segment of service.segment_ids) {
        const scope = `${passenger}:${segment}`;
        if (covered.has(scope)) return reject();
        covered.add(scope);
      }
    }
    seen.add(item.id);
    baggage += cents(service.total_amount) * BigInt(item.quantity);
  }
  // Recheck the combined amount before serializing an exact decimal preview.
  if (base + baggage > MAX_AMOUNT) return reject();

  // Explicitly label the calculated amount as a non-bookable sandbox preview.
  return {
    mode: 'TEST',
    bookable: false,
    availabilityGuaranteed: false,
    currency: offer.total_currency,
    fareTotal: amount(base),
    selectedBaggageTotal: amount(baggage),
    previewTotal: amount(base + baggage),
    selectedServiceCount: seen.size,
  };
}
