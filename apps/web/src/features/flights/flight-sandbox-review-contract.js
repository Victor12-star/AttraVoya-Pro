import { flightReviewSchema, secureFlightOfferSchema } from './travel-result-contract.js';

/**
 * Presentation validation only. Caller must bind the response to its own
 * authenticated request and selected reference; this is not booking consent.
 */
export function parseSandboxFlightReview(response, selected, now) {
  const review = flightReviewSchema.safeParse(response);
  const original = secureFlightOfferSchema.safeParse(selected);
  if (!review.success || !original.success || !Number.isFinite(now)) return null;

  const r = review.data;
  const s = original.data;
  const selectedExpiry = Date.parse(s.referenceExpiresAt);
  const reviewExpiry = Date.parse(r.reviewReferenceExpiresAt);
  if (
    selectedExpiry <= now ||
    selectedExpiry > Date.parse(s.expiresAt) ||
    reviewExpiry <= now ||
    reviewExpiry > selectedExpiry ||
    reviewExpiry > Date.parse(r.expiresAt) ||
    r.reviewReference === s.reference ||
    r.currency !== s.currency ||
    r.previousTotalAmount !== s.totalAmount ||
    r.priceChanged !== (Number(r.totalAmount) !== Number(s.totalAmount)) ||
    JSON.stringify(r.slices) !== JSON.stringify(s.slices)
  ) {
    return null;
  }

  return r;
}
