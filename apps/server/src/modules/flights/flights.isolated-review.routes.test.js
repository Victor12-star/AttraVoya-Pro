import jwt from '@fastify/jwt';
import Fastify from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import { describe, expect, it, vi } from 'vitest';

import { registerErrorHandler } from '../../errors/error-handler.js';
import { createDuffelSandboxProvider } from '../../integrations/flights/duffel-sandbox-provider.js';

import { isolatedFlightReviewRoutes } from './flights.isolated-review.routes.js';

const input = {
  origin: 'ARN',
  destination: 'LHR',
  departureDate: '2030-02-01',
  adults: 1,
};
const offer = {
  id: 'off_fixture123',
  live_mode: false,
  total_amount: '123.45',
  total_currency: 'GBP',
  expires_at: '2030-01-01T13:00:00Z',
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

/**
 * @param {typeof offer} [searchOffer]
 * @param {Function} [resolveBudget]
 * @param {object} [tripClient]
 */
async function fixture(searchOffer = offer, resolveBudget = undefined, tripClient = undefined) {
  let time = Date.parse('2030-01-01T12:00:00Z');
  const now = () => time;
  const app = Fastify({ logger: false, trustProxy: false });
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  registerErrorHandler(app);
  await app.register(jwt, { secret: 'isolated-flight-review-test-key-not-for-production' });
  const searchPayload = { data: { live_mode: false, offers: [searchOffer] } };
  const fetchImpl = vi.fn(async () => Response.json(searchPayload));
  const provider = createDuffelSandboxProvider({ token: 'duffel_test_fixture', fetchImpl, now });
  const isActive = vi.fn(async () => true);
  const admitSearch = vi.fn(async () => true);
  await app.register(isolatedFlightReviewRoutes, {
    provider,
    sessionRepository: { isActive },
    admitSearch,
    integrationTestOnly: true,
    resolveBudget,
    tripClient,
    now,
  });
  await app.ready();

  function headers(userId = 'user-a', sessionId = 'session-a') {
    return { authorization: `Bearer ${app.jwt.sign({ sub: userId, sid: sessionId })}` };
  }

  async function search() {
    return app.inject({ method: 'POST', url: '/search', headers: headers(), payload: input });
  }

  async function review(reference, auth = headers()) {
    return app.inject({
      method: 'POST',
      url: '/review',
      headers: auth,
      payload: { reference },
    });
  }

  const passenger = {
    givenName: 'Fixture',
    familyName: 'Traveller',
    birthDate: '1990-01-01',
    type: 'adult',
  };

  async function validate(reference, auth = headers(), passengers = [passenger]) {
    return app.inject({
      method: 'POST',
      url: '/passengers/validate',
      headers: auth,
      payload: { reference, passengers },
    });
  }

  async function refreshedSelection() {
    const reference = (await search()).json().offers[0].reference;
    fetchImpl.mockResolvedValueOnce(refreshedResponse());
    const response = await review(reference);
    expect(response.statusCode).toBe(200);
    return response.json().reviewReference;
  }

  function refreshedResponse() {
    return Response.json({ data: { ...offer, total_amount: '140.00' } });
  }

  return {
    app,
    search,
    review,
    headers,
    isActive,
    admitSearch,
    fetchImpl,
    refreshedResponse,
    refreshedSelection,
    validate,
    passenger,
    advance: (ms) => {
      time += ms;
    },
  };
}

describe('isolated session-bound flight review', () => {
  it('refuses registration without test-only approval', async () => {
    const app = Fastify();
    try {
      await expect(
        isolatedFlightReviewRoutes(app, {
          provider: {},
          sessionRepository: {},
          admitSearch: async () => false,
          integrationTestOnly: false,
        }),
      ).rejects.toThrow('explicit test-only registration');
    } finally {
      await app.close();
    }
  });

  it('uses opaque references, hides provider IDs and consumes a selection once', async () => {
    const f = await fixture();
    try {
      const search = await f.search();
      expect(search.statusCode).toBe(200);
      const reference = search.json().offers[0].reference;
      expect(reference).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(search.body).not.toContain(offer.id);
      expect(search.headers['cache-control']).toBe('private, no-store');
      f.fetchImpl.mockResolvedValueOnce(f.refreshedResponse());
      const responses = await Promise.all([f.review(reference), f.review(reference)]);
      expect(responses.map((response) => response.statusCode).sort()).toEqual([200, 404]);
      const success = responses.find((response) => response.statusCode === 200);
      expect(success?.json()).toMatchObject({
        comparisonGroup: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
        totalAmount: '140.00',
        previousTotalAmount: '123.45',
        priceChanged: true,
        bookable: false,
        availabilityGuaranteed: false,
      });
      expect(success?.body).not.toContain(offer.id);
      expect(success?.headers['cache-control']).toBe('private, no-store');
      expect(f.fetchImpl).toHaveBeenCalledTimes(2);
    } finally {
      await f.app.close();
    }
  });

  it('rejects forged, cross-user, cross-session and expired references before refresh', async () => {
    const f = await fixture();
    try {
      const reference = (await f.search()).json().offers[0].reference;
      expect((await f.review(reference, f.headers('user-b'))).statusCode).toBe(404);
      expect((await f.review(reference, f.headers('user-a', 'session-b'))).statusCode).toBe(404);
      expect((await f.review('x'.repeat(43))).statusCode).toBe(404);
      f.advance(300_001);
      expect((await f.review(reference)).statusCode).toBe(404);
      expect(f.fetchImpl).toHaveBeenCalledOnce();
    } finally {
      await f.app.close();
    }
  });

  it('rejects inactive sessions and denied admission before upstream access', async () => {
    const f = await fixture();
    try {
      f.isActive.mockResolvedValueOnce(false);
      expect((await f.search()).statusCode).toBe(401);
      f.admitSearch.mockResolvedValueOnce(false);
      expect((await f.search()).statusCode).toBe(401);
      expect(f.fetchImpl).not.toHaveBeenCalled();
    } finally {
      await f.app.close();
    }
  });

  it('does not disclose results after session revocation during refresh', async () => {
    const f = await fixture();
    try {
      const reference = (await f.search()).json().offers[0].reference;
      f.fetchImpl.mockImplementationOnce(async () => {
        f.isActive.mockResolvedValue(false);
        return f.refreshedResponse();
      });
      const result = await f.review(reference);
      expect(result.statusCode).toBe(401);
      expect(result.body).not.toContain('140.00');
      f.isActive.mockResolvedValue(true);
      expect((await f.review(reference)).statusCode).toBe(404);
    } finally {
      await f.app.close();
    }
  });

  it('validates passengers once without retaining or returning personal data', async () => {
    const f = await fixture();
    try {
      const reference = await f.refreshedSelection();
      expect(reference).toMatch(/^[A-Za-z0-9_-]{43}$/);
      const responses = await Promise.all([f.validate(reference), f.validate(reference)]);
      expect(responses.map((response) => response.statusCode).sort()).toEqual([200, 404]);
      const success = responses.find((response) => response.statusCode === 200);
      expect(success?.json()).toEqual({
        mode: 'TEST',
        bookable: false,
        validationStatus: 'DRAFT_VALIDATED',
        adults: 1,
        children: 0,
        passengerCount: 1,
      });
      expect(success?.body).not.toContain(f.passenger.birthDate);
      expect(success?.body).not.toContain(f.passenger.familyName);
      expect(success?.headers['cache-control']).toBe('private, no-store');
      expect(f.fetchImpl).toHaveBeenCalledTimes(2);
    } finally {
      await f.app.close();
    }
  });

  it('requires an owned review rather than an offer or another session reference', async () => {
    const f = await fixture();
    try {
      const offerReference = (await f.search()).json().offers[0].reference;
      expect((await f.validate(offerReference)).statusCode).toBe(404);
      const reference = await f.refreshedSelection();
      expect((await f.review(reference)).statusCode).toBe(404);
      expect((await f.validate(reference, f.headers('user-b'))).statusCode).toBe(404);
      const otherSession = f.headers('user-a', 'session-b');
      expect((await f.validate(reference, otherSession)).statusCode).toBe(404);
      f.advance(300_001);
      expect((await f.validate(reference)).statusCode).toBe(404);
      expect(f.fetchImpl).toHaveBeenCalledTimes(3);
    } finally {
      await f.app.close();
    }
  });

  it('rejects mismatched passenger ages without leaking the submitted details', async () => {
    const f = await fixture();
    try {
      const reference = await f.refreshedSelection();
      const invalid = [{ ...f.passenger, birthDate: '2025-01-01' }];
      const response = await f.validate(reference, f.headers(), invalid);
      expect(response.statusCode).toBe(400);
      expect(response.body).not.toContain(invalid[0].birthDate);
      expect((await f.validate(reference)).statusCode).toBe(404);
      expect(f.fetchImpl).toHaveBeenCalledTimes(2);
    } finally {
      await f.app.close();
    }
  });

  it('withholds passenger validation when the active session is revoked', async () => {
    const f = await fixture();
    try {
      const reference = await f.refreshedSelection();
      f.isActive.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
      const response = await f.validate(reference);
      expect(response.statusCode).toBe(401);
      expect(response.body).not.toContain('DRAFT_VALIDATED');
      expect((await f.validate(reference)).statusCode).toBe(404);
    } finally {
      await f.app.close();
    }
  });

  it('exposes review-scoped baggage positions and combines prices without provider IDs', async () => {
    const resolveBudget = vi.fn(async (scope) => ({
      ...scope,
      excludesReviewedFlight: true,
      record: {
        id: 'plan',
        budgetAmount: '1000.00',
        safetyReservePercent: '10.00',
        budgetCurrency: { code: 'GBP' },
      },
      spending: {
        currencyCode: 'GBP',
        recordedSpend: '500.00',
        outstandingCommittedCost: '100.00',
        remainingDays: 2,
      },
    }));
    const f = await fixture(offer, resolveBudget);
    try {
      const reference = (await f.search()).json().offers[0].reference;
      const bag = {
        id: 'ase_fixture123',
        type: 'baggage',
        total_amount: '15.25',
        total_currency: 'GBP',
        maximum_quantity: 2,
        passenger_ids: ['pas_fixture123'],
        segment_ids: ['seg_fixture123'],
      };
      const segments = [{ ...offer.slices[0].segments[0], id: 'seg_fixture123' }];
      const data = {
        ...offer,
        total_amount: '140.00',
        passengers: [{ id: 'pas_fixture123' }],
        slices: [{ segments }],
        available_services: [bag],
      };
      f.fetchImpl.mockResolvedValueOnce(Response.json({ data }));
      const reviewed = await f.review(reference);
      expect(reviewed.statusCode).toBe(200);
      const review = reviewed.json();
      expect(review.baggageOptions).toEqual([
        {
          optionIndex: 0,
          unitAmount: '15.25',
          currency: 'GBP',
          maximumQuantity: 2,
          passengerPositions: [1],
          segmentPositions: [1],
        },
      ]);
      for (const id of [bag.id, 'pas_fixture123', 'seg_fixture123']) {
        expect(reviewed.body).not.toContain(id);
      }
      const payload = {
        reference: review.reviewReference,
        passengers: [f.passenger],
        baggageSelections: [{ optionIndex: 0, quantity: 2 }],
      };
      const request = {
        method: /** @type {const} */ ('POST'),
        url: '/passengers/validate',
        payload,
      };
      const denied = await f.app.inject({ ...request, headers: f.headers('other') });
      expect(denied.statusCode).toBe(404);
      const validated = await f.app.inject({ ...request, headers: f.headers() });
      expect(validated.statusCode).toBe(200);
      expect(validated.json()).toMatchObject({
        validationStatus: 'DRAFT_VALIDATED',
        bookable: false,
        budgetPreview: { flightTotal: '170.50', remainingSpendable: '129.50' },
        baggagePreview: {
          fareTotal: '140.00',
          selectedBaggageTotal: '30.50',
          previewTotal: '170.50',
          availabilityGuaranteed: false,
        },
      });
      expect(resolveBudget).toHaveBeenCalledExactlyOnceWith({
        userId: 'user-a',
        sessionId: 'session-a',
        reviewReference: review.reviewReference,
      });
      expect(validated.body).not.toContain(f.passenger.birthDate);
      expect(validated.body).not.toContain(bag.id);
      expect(f.fetchImpl).toHaveBeenCalledTimes(2);
      expect((await f.app.inject({ ...request, headers: f.headers() })).statusCode).toBe(404);
    } finally {
      await f.app.close();
    }
  });

  it('does not present absent baggage inventory as a verified zero charge', async () => {
    const f = await fixture();
    try {
      const reference = (await f.search()).json().offers[0].reference;
      f.fetchImpl.mockResolvedValueOnce(f.refreshedResponse());
      const reviewed = await f.review(reference);
      expect(reviewed.json().baggageOptions).toBeNull();
      const response = await f.app.inject({
        method: 'POST',
        url: '/passengers/validate',
        headers: f.headers(),
        payload: {
          reference: reviewed.json().reviewReference,
          passengers: [f.passenger],
          baggageSelections: [],
        },
      });
      expect(response.statusCode).toBe(400);
      expect(response.body).not.toContain('previewTotal');
      expect(f.fetchImpl).toHaveBeenCalledTimes(2);
    } finally {
      await f.app.close();
    }
  });
});

it.each(['valid', 'duplicate', 'missing', 'wrong type', 'changed ID'])(
  'checks family positions with reordered twins: %s',
  async (scenario) => {
    const twins = [
      { id: 'pas_first', age: 5 },
      { id: 'pas_second', age: 5 },
    ];
    const adult = { id: 'pas_parent', type: 'adult' };
    const f = await fixture({ ...offer, passengers: [twins[0], adult, twins[1]] });
    try {
      const search = await f.app.inject({
        method: 'POST',
        url: '/search',
        headers: f.headers(),
        payload: { ...input, childAges: [5, 5] },
      });
      const second = scenario === 'changed ID' ? { id: 'pas_other', age: 5 } : twins[1];
      const data = {
        ...offer,
        passengers: [second, twins[0], adult],
        slices: [{ segments: [{ ...offer.slices[0].segments[0], id: 'seg_one' }] }],
        available_services: [second, twins[0]].map((person, index) => ({
          id: `ase_bag${index}`,
          type: 'baggage',
          total_amount: '10.00',
          total_currency: 'GBP',
          maximum_quantity: 1,
          passenger_ids: [person.id],
          segment_ids: ['seg_one'],
        })),
      };
      f.fetchImpl.mockResolvedValueOnce(Response.json({ data }));
      const reviewed = await f.review(search.json().offers[0].reference);
      const view = reviewed.json();
      expect(view.passengerCount).toBe(3);
      expect(view.party).toEqual({ adults: 1, childAges: [5, 5] });
      expect(reviewed.body).not.toContain('pas_');
      if (scenario === 'changed ID') {
        expect(view.baggageOptions).toBeNull();
      } else {
        expect(view.baggageOptions.map((item) => item.passengerPositions)).toEqual([[3], [2]]);
      }
      const child = { ...f.passenger, type: 'child', birthDate: '2024-06-01' };
      const passengers = [
        {
          ...child,
          givenName: 'Second',
          ...(scenario === 'missing' ? {} : { passengerPosition: 3 }),
        },
        { ...f.passenger, passengerPosition: 1 },
        { ...child, givenName: 'First', passengerPosition: 2 },
      ];
      if (scenario === 'duplicate') passengers[2].passengerPosition = 3;
      if (scenario === 'wrong type') {
        passengers[1].passengerPosition = 2;
        passengers[2].passengerPosition = 1;
      }
      const result = await f.app.inject({
        method: 'POST',
        url: '/passengers/validate',
        headers: f.headers(),
        payload: {
          reference: view.reviewReference,
          passengers,
          baggageSelections: [
            { optionIndex: 0, quantity: 1 },
            { optionIndex: 1, quantity: 1 },
          ],
        },
      });
      expect(result.statusCode).toBe(scenario === 'valid' ? 200 : 400);
      if (scenario === 'valid') expect(result.json().baggagePreview.previewTotal).toBe('143.45');
      else expect(result.body).not.toContain('previewTotal');
    } finally {
      await f.app.close();
    }
  },
);

it.each(['valid', 'foreign', 'hotel', 'flight', 'unknown', 'currency', 'expired'])(
  'uses owned recorded expenses for a saved flight preview: %s',
  async (scenario) => {
    const findFirst = vi.fn(async () => ({
      id: 'trip-a',
      userId: scenario === 'foreign' ? 'other' : 'user-a',
      budgetLimit: '1000.00',
      budgetCurrency: { code: scenario === 'currency' ? 'SEK' : 'GBP' },
      budgetPlans: [{ reserveAmount: '103.27' }],
      expenses: [
        {
          category:
            scenario === 'hotel'
              ? 'ACCOMMODATION'
              : scenario === 'flight'
                ? 'FLIGHTS'
                : scenario === 'unknown'
                  ? 'OTHER'
                  : 'FOOD',
          amount: '100.10',
          currency: { code: scenario === 'currency' ? 'SEK' : 'GBP' },
        },
      ],
    }));
    const f = await fixture(offer, undefined, { trip: { findFirst } });
    try {
      const reference = (await f.search()).json().offers[0].reference;
      const segments = [{ ...offer.slices[0].segments[0], id: 'seg_one' }];
      f.fetchImpl.mockResolvedValueOnce(
        Response.json({
          data: {
            ...offer,
            passengers: [{ id: 'pas_one' }],
            slices: [{ segments }],
            available_services: [
              {
                id: 'ase_one',
                type: 'baggage',
                total_amount: '15.25',
                total_currency: 'GBP',
                maximum_quantity: 2,
                passenger_ids: ['pas_one'],
                segment_ids: ['seg_one'],
              },
            ],
          },
        }),
      );
      const review = await f.app.inject({
        method: 'POST',
        url: '/review',
        headers: f.headers(),
        payload: { reference, tripId: 'trip-a' },
      });
      expect(review.statusCode).toBe(200);
      if (scenario === 'expired') f.advance(310000);
      const result = await f.app.inject({
        method: 'POST',
        url: '/passengers/validate',
        headers: f.headers(),
        payload: {
          reference: review.json().reviewReference,
          passengers: [f.passenger],
          baggageSelections: [{ optionIndex: 0, quantity: 2 }],
        },
      });
      if (scenario === 'expired') {
        expect(result.statusCode).toBe(404);
        expect(findFirst).not.toHaveBeenCalled();
        return;
      }
      expect(findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'trip-a', userId: 'user-a' } }),
      );
      expect(result.statusCode).toBe(scenario === 'foreign' ? 404 : 200);
      if (scenario === 'hotel') {
        expect(result.json().budgetPreview.remainingSpendable).toBe('642.68');
        expect(result.json().budgetPreview.stayAllowance).toBeUndefined();
      } else if (scenario === 'valid') {
        expect(result.json().budgetPreview).toMatchObject({
          basis: 'RECORDED_SPEND_PLUS_TEST_FLIGHT',
          flightTotal: '153.95',
          remainingSpendable: '642.68',
          stayAllowance: { protectedReserve: '103.27' },
        });
      } else expect(result.json().budgetPreview).toBeUndefined();
      expect(result.body).not.toContain('trip-a');
    } finally {
      await f.app.close();
    }
  },
);
