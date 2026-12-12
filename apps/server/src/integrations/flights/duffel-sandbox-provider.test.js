import { describe, expect, it, vi } from 'vitest';

import { createDuffelSandboxProvider } from './duffel-sandbox-provider.js';

const now = () => Date.parse('2030-01-01T12:00:00Z');
const input = {
  origin: 'ARN',
  destination: 'LHR',
  departureDate: '2030-02-01',
  adults: 1,
  childAges: [5],
};

function offer() {
  return {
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
}

function fixture(data = { live_mode: false, offers: [offer()] }) {
  const fetchImpl = vi.fn(async () => Response.json({ data }));
  const provider = createDuffelSandboxProvider({
    token: 'duffel_test_fixture',
    fetchImpl,
    now,
  });
  return { provider, fetchImpl };
}

describe('isolated Duffel flight search', () => {
  it('rejects credentials that are not test credentials', () => {
    expect(() => createDuffelSandboxProvider({ token: 'not-a-test-token' })).toThrow(
      'sandbox credential',
    );
  });

  it('sends bounded passenger and route parameters and labels all offers as test-only', async () => {
    const f = fixture();
    const result = await f.provider.search(input);
    expect(result).toMatchObject({
      provider: 'duffel',
      mode: 'TEST',
      bookable: false,
      offers: [
        {
          mode: 'TEST',
          bookable: false,
          offerId: 'off_fixture123',
          totalAmount: '123.45',
          currency: 'GBP',
          slices: [{ segments: [{ operatingCarrier: 'Fixture airline' }] }],
        },
      ],
    });
    expect(f.fetchImpl).toHaveBeenCalledOnce();
    expect(f.fetchImpl).toHaveBeenCalledWith(
      'https://api.duffel.com/air/offer_requests?return_offers=true',
      expect.objectContaining({ method: 'POST', redirect: 'error' }),
    );
  });

  it('creates a second reversed slice for a return trip', async () => {
    const response = offer();
    response.slices.push({
      segments: [
        {
          ...response.slices[0].segments[0],
          origin: { iata_code: 'LHR' },
          destination: { iata_code: 'ARN' },
          departing_at: '2030-02-10T10:00:00',
          arriving_at: '2030-02-10T12:00:00',
        },
      ],
    });
    const f = fixture({ live_mode: false, offers: [response] });
    const result = await f.provider.search({ ...input, returnDate: '2030-02-10' });
    expect(result.offers).toHaveLength(1);
    expect(f.fetchImpl).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        body: JSON.stringify({
          data: {
            slices: [
              { origin: 'ARN', destination: 'LHR', departure_date: '2030-02-01' },
              { origin: 'LHR', destination: 'ARN', departure_date: '2030-02-10' },
            ],
            passengers: [{ type: 'adult' }, { age: 5 }],
            cabin_class: 'economy',
          },
        }),
      }),
    );
  });

  it('rejects invalid searches before reaching the provider', async () => {
    const f = fixture();
    for (const invalid of [
      { ...input, destination: input.origin },
      { ...input, departureDate: '2029-01-01' },
      { ...input, departureDate: '2030-02-30' },
      { ...input, returnDate: '2030-01-31' },
      { ...input, adults: 9 },
      { ...input, childAges: [1] },
      { ...input, unexpected: true },
    ]) {
      await expect(f.provider.search(invalid)).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
      });
    }
    expect(f.fetchImpl).not.toHaveBeenCalled();
  });

  it('rejects a response that claims live mode', async () => {
    const f = fixture({ live_mode: true, offers: [offer()] });
    await expect(f.provider.search(input)).rejects.toMatchObject({
      code: 'PROVIDER_RESPONSE_ERROR',
    });
  });

  it('discards expired, malformed and live-mode offers', async () => {
    const f = fixture({
      live_mode: false,
      offers: [
        { ...offer(), live_mode: true },
        { ...offer(), expires_at: '2029-01-01T12:00:00Z' },
        { ...offer(), total_amount: 'invalid' },
        { ...offer(), slices: [] },
        offer(),
      ],
    });
    expect((await f.provider.search(input)).offers).toHaveLength(1);
  });

  it('returns an honest empty sandbox result when no offers exist', async () => {
    const f = fixture({ live_mode: false, offers: [] });
    expect(await f.provider.search(input)).toEqual({
      provider: 'duffel',
      mode: 'TEST',
      bookable: false,
      offers: [],
    });
  });

  it('refreshes only an issued offer and reports a changed test price', async () => {
    const f = fixture();
    const search = await f.provider.search(input);
    const selected = search.offers[0];
    await expect(f.provider.refreshOffer({ ...selected })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
    expect(f.fetchImpl).toHaveBeenCalledOnce();

    f.fetchImpl.mockResolvedValueOnce(
      Response.json({ data: { ...offer(), total_amount: '140.00' } }),
    );
    const refreshed = await f.provider.refreshOffer(selected);
    expect(refreshed).toMatchObject({
      mode: 'TEST',
      bookable: false,
      priceStatus: 'REFRESHED_TEST',
      previousTotalAmount: '123.45',
      totalAmount: '140.00',
      priceChanged: true,
      availabilityGuaranteed: false,
    });
    expect(f.fetchImpl).toHaveBeenLastCalledWith(
      'https://api.duffel.com/air/offers/off_fixture123?return_available_services=true',
      expect.objectContaining({ method: 'GET', redirect: 'error' }),
    );
  });

  it('previews baggage from only the latest server-owned refreshed inventory', async () => {
    const f = fixture();
    const selected = (await f.provider.search(input)).offers[0];
    const raw = offer();
    const segments = [{ ...raw.slices[0].segments[0], id: 'seg_fixture123' }];
    const service = {
      id: 'ase_fixture123',
      type: 'baggage',
      total_amount: '15.25',
      total_currency: 'GBP',
      maximum_quantity: 2,
      passenger_ids: ['pas_fixture123'],
      segment_ids: ['seg_fixture123'],
    };
    const data = {
      ...raw,
      passengers: [{ id: 'pas_fixture123' }, { id: 'pas_fixture456' }],
      slices: [{ segments }],
      available_services: [service],
    };
    f.fetchImpl.mockResolvedValueOnce(Response.json({ data }));
    const review = await f.provider.refreshOffer(selected);
    expect(f.provider.listBaggageOptions(review)).toBeNull();
    const options = [{ optionIndex: 0, quantity: 1 }];
    expect(() => f.provider.previewBaggageOptions(review, options)).toThrow();
    const selection = [{ id: service.id, quantity: 2 }];
    expect(f.provider.previewBaggage(review, selection)).toMatchObject({
      fareTotal: '123.45',
      selectedBaggageTotal: '30.50',
      previewTotal: '153.95',
      bookable: false,
    });
    expect(() => f.provider.previewBaggage({ ...review }, selection)).toThrow();
    expect(JSON.stringify(review)).not.toContain(service.id);
    expect(f.fetchImpl).toHaveBeenCalledTimes(2);

    f.fetchImpl.mockResolvedValueOnce(Response.json({ data: raw }));
    const withoutInventory = await f.provider.refreshOffer(selected);
    expect(() => f.provider.previewBaggage(withoutInventory, [])).toThrow();
    expect(() => f.provider.previewBaggage(review, selection)).toThrow();
  });

  it('rejects changed identity, itinerary, currency, expiry and live-mode refreshes', async () => {
    const f = fixture();
    const selected = (await f.provider.search(input)).offers[0];
    const changed = offer();
    changed.slices[0].segments[0].departing_at = '2030-02-01T11:00:00';
    for (const invalid of [
      { ...offer(), id: 'off_other123' },
      { ...offer(), total_currency: 'USD' },
      { ...offer(), live_mode: true },
      { ...offer(), expires_at: '2029-01-01T12:00:00Z' },
      changed,
    ]) {
      f.fetchImpl.mockResolvedValueOnce(Response.json({ data: invalid }));
      await expect(f.provider.refreshOffer(selected)).rejects.toMatchObject({
        code: 'PROVIDER_RESPONSE_ERROR',
      });
    }
  });

  it('does not trust changes made to the returned search object', async () => {
    const f = fixture();
    const selected = (await f.provider.search(input)).offers[0];
    selected.offerId = 'off_other123';
    selected.totalAmount = '1.00';
    f.fetchImpl.mockResolvedValueOnce(Response.json({ data: offer() }));
    expect(await f.provider.refreshOffer(selected)).toMatchObject({
      offerId: 'off_fixture123',
      previousTotalAmount: '123.45',
      priceChanged: false,
    });
  });
});
