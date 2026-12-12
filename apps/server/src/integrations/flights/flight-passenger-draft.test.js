import { describe, expect, it, vi } from 'vitest';

import { createDuffelSandboxProvider } from './duffel-sandbox-provider.js';
import { validatePassengerDraft } from './flight-passenger-draft.js';

const now = Date.parse('2030-01-01T12:00:00Z');
const query = {
  origin: 'ARN',
  destination: 'LHR',
  departureDate: '2030-02-01',
  adults: 1,
  childAges: [5],
};

const adult = {
  givenName: 'Élodie',
  familyName: "O'Example",
  birthDate: '1990-01-01',
  type: 'adult',
};
const child = {
  givenName: 'Fixture',
  familyName: 'Example',
  birthDate: '2024-06-01',
  type: 'child',
};
const input = { passengers: [adult, child] };

describe('isolated flight passenger draft validation', () => {
  it('accepts matching passenger ages without returning personal data', () => {
    const result = validatePassengerDraft(input, query, now);
    expect(result).toEqual({
      mode: 'TEST',
      bookable: false,
      validationStatus: 'DRAFT_VALIDATED',
      adults: 1,
      children: 1,
      passengerCount: 2,
    });
    expect(JSON.stringify(result)).not.toContain(adult.birthDate);
    expect(JSON.stringify(result)).not.toContain(adult.givenName);
  });

  it('rejects invalid ages, passenger counts, extra fields and control characters', () => {
    for (const invalid of [
      { passengers: [adult] },
      { passengers: [adult, { ...child, birthDate: '2025-06-01' }] },
      { passengers: [adult, { ...child, birthDate: '2031-01-01' }] },
      { passengers: [adult, { ...child, birthDate: '2024-02-30' }] },
      { passengers: [{ ...adult, birthDate: '2020-01-01' }, child] },
      { passengers: [{ ...adult, givenName: '123' }, child] },
      { passengers: [{ ...adult, familyName: 'Example\nName' }, child] },
      { passengers: [{ ...adult, passportNumber: 'fixture' }, child] },
      { ...input, currency: 'USD' },
    ]) {
      expect(() => validatePassengerDraft(invalid, query, now)).toThrow(
        'Passenger details do not match',
      );
    }
  });

  it('rejects children whose age changes during the selected return trip', () => {
    expect(() =>
      validatePassengerDraft(input, { ...query, returnDate: '2030-06-02' }, now),
    ).toThrow('Passenger details do not match');
  });

  it('requires an unexpired server-owned refreshed offer before validating passengers', async () => {
    const raw = {
      id: 'off_fixture123',
      live_mode: false,
      total_amount: '123.45',
      total_currency: 'GBP',
      expires_at: '2030-01-01T12:30:00Z',
      slices: [
        {
          segments: [
            {
              origin: { iata_code: 'ARN' },
              destination: { iata_code: 'LHR' },
              operating_carrier: { name: 'Fixture airline' },
              departing_at: '2030-02-01T10:00:00',
              arriving_at: '2030-02-01T12:00:00',
            },
          ],
        },
      ],
    };
    let time = now;
    const fetchImpl = vi.fn(async () => Response.json({ data: raw }));
    const searchResponse = Response.json({ data: { live_mode: false, offers: [raw] } });
    fetchImpl.mockResolvedValueOnce(searchResponse);
    const provider = createDuffelSandboxProvider({
      token: 'duffel_test_fixture',
      fetchImpl,
      now: () => time,
    });
    const offer = (await provider.search(query)).offers[0];
    expect(() => provider.validatePassengers(offer, input)).toThrow('flight review');
    const review = await provider.refreshOffer(offer);
    expect(() => provider.validatePassengers({ ...review }, input)).toThrow('flight review');
    expect(provider.validatePassengers(review, input)).toMatchObject({ passengerCount: 2 });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    time += 31 * 60_000;
    expect(() => provider.validatePassengers(review, input)).toThrow('flight review');
  });
});
