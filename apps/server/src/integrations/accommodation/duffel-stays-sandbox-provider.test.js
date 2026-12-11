import { describe, expect, it, vi } from 'vitest';

import { createDuffelStaysSandboxProvider } from './duffel-stays-sandbox-provider.js';

const now = () => Date.parse('2030-01-01T12:00:00Z');
const input = {
  latitude: 51.5071,
  longitude: -0.1416,
  checkIn: '2030-02-01',
  checkOut: '2030-02-05',
  adults: 2,
  childAges: [5],
  rooms: 1,
};

function stay() {
  return {
    id: 'srr_fixture123',
    check_in_date: input.checkIn,
    check_out_date: input.checkOut,
    rooms: 1,
    expires_at: '2030-01-01T13:00:00Z',
    cheapest_rate_total_amount: '799.00',
    cheapest_rate_currency: 'GBP',
    accommodation: {
      id: 'acc_fixture123',
      name: 'Fixture hotel',
      photos: [
        { url: 'https://assets.duffel.com/img/stays/image.jpg' },
        { url: 'http://assets.duffel.com/insecure.jpg' },
        { url: 'https://untrusted.example/image.jpg' },
        { url: 'https://assets.duffel.com/img/stays/image.jpg' },
      ],
      rooms: [{ name: 'Unverified room', rates: [{ total_amount: '1.00' }] }],
    },
  };
}

/** @param {unknown} [data] */
function fixture(data = { results: [stay()] }) {
  const fetchImpl = vi.fn(async () => Response.json({ data }));
  const provider = createDuffelStaysSandboxProvider({
    token: 'duffel_test_fixture',
    fetchImpl,
    now,
  });
  return { provider, fetchImpl };
}

describe('isolated Duffel accommodation search', () => {
  it('refuses non-test credentials', () => {
    expect(() => createDuffelStaysSandboxProvider({ token: 'not-a-test-token' })).toThrow(
      'sandbox credential',
    );
  });

  it('submits dates, coordinates, guests and rooms to the documented search endpoint', async () => {
    const f = fixture();
    await f.provider.search(input);
    expect(f.fetchImpl).toHaveBeenCalledOnce();
    expect(f.fetchImpl).toHaveBeenCalledWith(
      'https://api.duffel.com/stays/search',
      expect.objectContaining({
        method: 'POST',
        redirect: 'error',
        body: JSON.stringify({
          data: {
            location: {
              radius: 5,
              geographic_coordinates: { latitude: input.latitude, longitude: input.longitude },
            },
            check_in_date: input.checkIn,
            check_out_date: input.checkOut,
            guests: [{ type: 'adult' }, { type: 'adult' }, { type: 'child', age: 5 }],
            rooms: 1,
          },
        }),
      }),
    );
  });

  it('returns only preliminary test prices and approved property media', async () => {
    const f = fixture();
    const response = await f.provider.search(input);
    expect(response).toEqual({
      provider: 'duffel',
      mode: 'TEST',
      bookable: false,
      results: [
        {
          provider: 'duffel',
          mode: 'TEST',
          bookable: false,
          priceStatus: 'SEARCH_ONLY',
          searchResultId: 'srr_fixture123',
          accommodationId: 'acc_fixture123',
          name: 'Fixture hotel',
          totalAmount: '799.00',
          currency: 'GBP',
          checkIn: input.checkIn,
          checkOut: input.checkOut,
          rooms: 1,
          expiresAt: '2030-01-01T13:00:00Z',
          propertyPhotos: ['https://assets.duffel.com/img/stays/image.jpg'],
          roomsVerified: false,
        },
      ],
    });
  });

  it('rejects invalid date, location and occupancy requests before upstream access', async () => {
    const f = fixture();
    for (const invalid of [
      { ...input, latitude: 91 },
      { ...input, checkOut: input.checkIn },
      { ...input, checkIn: '2029-12-30' },
      { ...input, checkOut: '2030-12-01' },
      { ...input, rooms: 3 },
      { ...input, childAges: [18] },
      { ...input, adults: 8 },
      { ...input, unexpected: true },
    ]) {
      await expect(f.provider.search(invalid)).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
      });
    }
    expect(f.fetchImpl).not.toHaveBeenCalled();
  });

  it('discards expired, mismatched and malformed results and duplicate IDs', async () => {
    const f = fixture({
      results: [
        { ...stay(), expires_at: '2029-01-01T00:00:00Z' },
        { ...stay(), rooms: 2 },
        { ...stay(), cheapest_rate_total_amount: 'invalid' },
        stay(),
        stay(),
      ],
    });
    expect((await f.provider.search(input)).results).toHaveLength(1);
  });

  it('rejects live-mode or malformed search envelopes', async () => {
    for (const data of [{ live_mode: true, results: [] }, { results: 'invalid' }]) {
      const f = fixture(data);
      await expect(f.provider.search(input)).rejects.toMatchObject({
        code: 'PROVIDER_RESPONSE_ERROR',
      });
    }
  });

  it('returns honest empty results without invented rooms or prices', async () => {
    const f = fixture({ results: [] });
    expect(await f.provider.search(input)).toEqual({
      provider: 'duffel',
      mode: 'TEST',
      bookable: false,
      results: [],
    });
  });
  it('fetches room-specific photos and preliminary rates from an issued search result', async () => {
    const f = fixture();
    const search = await f.provider.search(input);
    f.fetchImpl.mockResolvedValueOnce(
      Response.json({
        data: {
          ...stay(),
          accommodation: {
            ...stay().accommodation,
            rooms: [
              {
                name: 'Fixture double',
                photos: [{ url: 'https://assets.duffel.com/img/stays/room.jpg' }],
                rates: [
                  {
                    id: 'rat_fixture123',
                    total_amount: '820.00',
                    total_currency: 'GBP',
                    expires_at: '2030-01-01T12:30:00Z',
                    quantity_available: 2,
                  },
                ],
              },
            ],
          },
        },
      }),
    );
    const result = await f.provider.fetchRates(search.results[0]);
    expect(result.roomOptions).toEqual([
      {
        name: 'Fixture double',
        roomPhotos: ['https://assets.duffel.com/img/stays/room.jpg'],
        rates: [
          {
            rateId: 'rat_fixture123',
            totalAmount: '820.00',
            currency: 'GBP',
            expiresAt: '2030-01-01T12:30:00Z',
            priceStatus: 'RATE_ONLY',
            bookable: false,
          },
        ],
      },
    ]);
    expect(f.fetchImpl).toHaveBeenLastCalledWith(
      'https://api.duffel.com/stays/search_results/srr_fixture123/actions/fetch_all_rates',
      expect.objectContaining({ method: 'POST', redirect: 'error' }),
    );
  });

  it('rejects forged search objects and mismatched provider accommodation IDs', async () => {
    const f = fixture();
    const search = await f.provider.search(input);
    await expect(f.provider.fetchRates({ ...search.results[0] })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
    expect(f.fetchImpl).toHaveBeenCalledOnce();
    f.fetchImpl.mockResolvedValueOnce(
      Response.json({
        data: {
          ...stay(),
          accommodation: { ...stay().accommodation, id: 'acc_other123' },
        },
      }),
    );
    await expect(f.provider.fetchRates(search.results[0])).rejects.toMatchObject({
      code: 'PROVIDER_RESPONSE_ERROR',
    });
  });
  it('creates a sandbox quote only for an issued room rate and preserves extra charges', async () => {
    const f = fixture();
    const search = await f.provider.search(input);
    const rawRate = {
      id: 'rat_fixture123',
      total_amount: '820.00',
      total_currency: 'GBP',
      expires_at: '2030-01-01T12:30:00Z',
      quantity_available: 2,
    };
    const accommodation = {
      ...stay().accommodation,
      rooms: [{ name: 'Double', rates: [rawRate] }],
    };
    f.fetchImpl.mockResolvedValueOnce(Response.json({ data: { ...stay(), accommodation } }));
    const rooms = await f.provider.fetchRates(search.results[0]);
    const rate = rooms.roomOptions[0].rates[0];

    await expect(f.provider.createQuote({ ...rate })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
    const data = {
      id: 'quo_fixture123',
      guests: [{ type: 'adult' }, { type: 'adult' }, { type: 'child', age: 5 }],
      check_in_date: input.checkIn,
      check_out_date: input.checkOut,
      rooms: 1,
      total_amount: '850.00',
      total_currency: 'GBP',
      tax_amount: '25.00',
      tax_currency: 'GBP',
      due_at_accommodation_amount: '10.00',
      due_at_accommodation_currency: 'GBP',
      accommodation: {
        ...accommodation,
        rooms: [{ name: 'Double', rates: [{ ...rawRate, total_amount: '850.00' }] }],
      },
    };
    f.fetchImpl.mockResolvedValueOnce(Response.json({ data }));
    const quote = await f.provider.createQuote(rate);
    expect(quote).toMatchObject({
      quoteId: 'quo_fixture123',
      rateId: 'rat_fixture123',
      mode: 'TEST',
      bookable: false,
      totalAmount: '850.00',
      priceChanged: true,
      taxes: { amount: '25.00', currency: 'GBP' },
      dueAtAccommodation: { amount: '10.00', currency: 'GBP' },
    });
    expect(f.fetchImpl).toHaveBeenLastCalledWith(
      'https://api.duffel.com/stays/quotes',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ data: { rate_id: 'rat_fixture123' } }),
      }),
    );

    for (const invalid of [
      { ...data, rooms: 2 },
      { ...data, guests: [{ type: 'adult' }] },
      { ...data, guests: [{ type: 'adult' }, { type: 'adult' }, { type: 'child', age: 6 }] },
      { ...data, tax_amount: 'invalid' },
      { ...data, total_currency: 'USD' },
    ]) {
      f.fetchImpl.mockResolvedValueOnce(Response.json({ data: invalid }));
      await expect(f.provider.createQuote(rate)).rejects.toMatchObject({
        code: 'PROVIDER_RESPONSE_ERROR',
      });
    }
  });
});
