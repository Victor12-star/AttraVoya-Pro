import { z } from 'zod';

// Validate the airport code format and ISO calendar dates at the request boundary.
const airport = z.string().regex(/^[A-Z]{3}$/);
const date = z.iso.date();

// Define the supported search parameters, cabin classes and bounded passenger counts.
export const flightSearchSchema = z
  .object({
    origin: airport,
    destination: airport,
    departureDate: date,
    returnDate: date.optional(),
    adults: z.number().int().min(1).max(9),
    childAges: z.array(z.number().int().min(2).max(17)).max(8).default([]),
    cabin: z.enum(['economy', 'premium_economy', 'business', 'first']).default('economy'),
  })
  // Reject unexpected fields, same-airport trips, reversed dates and oversized travel parties.
  .strict()
  .refine((value) => value.origin !== value.destination, {
    message: 'Origin and destination must differ.',
  })
  .refine((value) => !value.returnDate || value.returnDate >= value.departureDate, {
    message: 'Return must not precede departure.',
  })
  .refine((value) => value.adults + value.childAges.length <= 9, {
    message: 'A maximum of nine passengers is supported.',
  });
