import { z } from 'zod';

export const staysSearchSchema = z
  .object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    radiusKm: z.number().int().min(1).max(20).default(5),
    checkIn: z.iso.date(),
    checkOut: z.iso.date(),
    adults: z.number().int().min(1).max(8),
    childAges: z.array(z.number().int().min(0).max(17)).max(8).default([]),
    rooms: z.number().int().min(1).max(4),
  })
  .strict()
  .refine((value) => value.checkOut > value.checkIn, {
    message: 'Check-out must follow check-in.',
  })
  .refine((value) => value.rooms <= value.adults, {
    message: 'At least one adult per room is required.',
  })
  .refine((value) => value.adults + value.childAges.length <= 8, {
    message: 'A maximum of eight guests is supported.',
  });
