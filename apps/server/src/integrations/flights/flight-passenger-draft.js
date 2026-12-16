import { z } from 'zod';

import { ValidationError } from '../../errors/app-error.js';

// Accept bounded international names with at least one letter and no Unicode control or format characters.
const passengerName = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .refine((value) => /\p{L}/u.test(value))
  .refine((value) => !/\p{C}/u.test(value));

// The strict draft schema rejects extra fields, including unsolicited identity document data.
const passenger = z
  .object({
    passengerPosition: z.number().int().min(1).max(9).optional(),
    givenName: passengerName,
    familyName: passengerName,
    birthDate: z.iso.date(),
    type: z.enum(['adult', 'child']),
  })
  .strict();

const passengers = z.array(passenger).min(1).max(9);
export const passengerDraftSchema = z.object({ passengers }).strict();

// Calculate age on a travel date rather than using the traveller's age at submission.
function ageAt(birthDate, date) {
  const birthYear = Number(birthDate.slice(0, 4));
  const year = Number(date.slice(0, 4));
  return year - birthYear - Number(date.slice(5) < birthDate.slice(5));
}

/**
 * Local validation only. The caller supplies the original server-owned search.
 * Do not retain, log or return passenger names or birth dates.
 * Provider passenger IDs, identity documents and booking remain separate gates.
 */
export function validatePassengerDraft(input, query, now, requirePositions = false) {
  // Parse without coercing types; return a generic rejection that does not expose passenger details.
  const parsed = passengerDraftSchema.safeParse(input);
  const reject = () => {
    throw new ValidationError('Passenger details do not match the selected flight.');
  };
  if (!parsed.success || !Number.isFinite(now)) return reject();

  // Compare ISO calendar dates and enforce the party size from the original server-owned search.
  const today = new Date(now).toISOString().slice(0, 10);
  if (query.departureDate < today) return reject();
  const expectedCount = query.adults + query.childAges.length;
  if (parsed.data.passengers.length !== expectedCount) return reject();

  // Positions, when supplied or required, identify each traveller slot exactly once.
  const positions = new Set();
  const positioned =
    requirePositions || parsed.data.passengers.some((p) => p.passengerPosition !== undefined);
  let adults = 0;
  const children = [];
  for (const item of parsed.data.passengers) {
    if (item.birthDate > today) return reject();
    const age = ageAt(item.birthDate, query.departureDate);
    const returnAge = ageAt(item.birthDate, query.returnDate ?? query.departureDate);
    if (age < 0 || age > 120 || returnAge > 120) return reject();
    if (positioned) {
      const position = item.passengerPosition;
      if (!position || position > expectedCount || positions.has(position)) return reject();
      positions.add(position);
      if (position <= query.adults) {
        if (item.type !== 'adult') return reject();
      } else if (item.type !== 'child' || age !== query.childAges[position - query.adults - 1]) {
        return reject();
      }
    }
    // Independently verify age categories, even when passenger positions are valid.
    if (item.type === 'adult') {
      if (age < 18) return reject();
      adults += 1;
    } else {
      // Do not assume a child's fare is still valid after an adult-age transition.
      if (age < 2 || age > 17 || returnAge !== age) return reject();
      children.push(age);
    }
  }

  // Match the multiset of child ages, including repeated ages, against the original request.
  children.sort((a, b) => a - b);
  const expectedAges = [...query.childAges].sort((a, b) => a - b);
  if (
    adults !== query.adults ||
    children.length !== expectedAges.length ||
    children.some((age, index) => age !== expectedAges[index])
  ) {
    return reject();
  }

  // Return only aggregate validation evidence; this is not a bookable passenger manifest.
  return {
    mode: 'TEST',
    bookable: false,
    validationStatus: 'DRAFT_VALIDATED',
    adults,
    children: children.length,
    passengerCount: expectedCount,
  };
}
