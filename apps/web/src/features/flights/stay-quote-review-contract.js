import { z } from 'zod';

const currency = z.string().regex(/^[A-Z]{3}$/);
function isAmount(value) {
  const parts = value.split('.');
  return (
    parts.length <= 2 &&
    /^[0-9]{1,10}$/.test(parts[0]) &&
    (parts.length === 1 || /^[0-9]{1,3}$/.test(parts[1]))
  );
}

function isParseableTime(value) {
  return Number.isFinite(Date.parse(value));
}

const amount = z.string().max(14).refine(isAmount);
const expiry = z.string().max(40).refine(isParseableTime);
const charge = z.object({ amount, currency }).nullable();
const quoteSchema = z.object({
  provider: z.literal('duffel'),
  mode: z.literal('TEST'),
  bookable: z.literal(false),
  priceStatus: z.literal('QUOTED_TEST'),
  checkIn: z.iso.date(),
  checkOut: z.iso.date(),
  rooms: z.number().int().min(1).max(4),
  totalAmount: amount.refine((value) => Number(value) > 0),
  currency,
  priceChanged: z.boolean(),
  rateExpiresAt: expiry,
  taxes: charge,
  fees: charge,
  deposit: charge,
  dueAtAccommodation: charge,
});
const selectionSchema = z.object({
  propertyName: z.string().trim().min(1).max(200),
  roomName: z.string().trim().min(1).max(200),
  checkIn: z.iso.date(),
  checkOut: z.iso.date(),
  rooms: z.number().int().min(1).max(4),
  totalAmount: amount.refine((value) => Number(value) > 0),
  currency,
});

/** A review is scoped to the locally selected room, not an authorization to pay. */
export function parseSandboxStayReview(response, selected, now) {
  const quote = quoteSchema.safeParse(response);
  const selection = selectionSchema.safeParse(selected);
  if (!quote.success || !selection.success || !Number.isFinite(now)) return null;
  const q = quote.data;
  const s = selection.data;
  if (
    q.checkIn !== s.checkIn ||
    q.checkOut !== s.checkOut ||
    q.checkOut <= q.checkIn ||
    q.rooms !== s.rooms ||
    q.currency !== s.currency ||
    Date.parse(q.rateExpiresAt) <= now ||
    q.priceChanged !== (Number(q.totalAmount) !== Number(s.totalAmount))
  ) {
    return null;
  }

  return { quote: q, selection: s };
}
