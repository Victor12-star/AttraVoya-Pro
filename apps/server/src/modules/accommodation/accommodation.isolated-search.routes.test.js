import jwt from '@fastify/jwt';
import Fastify from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import { describe, expect, it, vi } from 'vitest';

import { registerErrorHandler } from '../../errors/error-handler.js';
import { createDuffelStaysSandboxProvider } from '../../integrations/accommodation/duffel-stays-sandbox-provider.js';
import { isolatedStaySearchRoutes } from './accommodation.isolated-search.routes.js';

const input = {
  latitude: 51.5,
  longitude: -0.1,
  checkIn: '2030-02-01',
  checkOut: '2030-02-05',
  adults: 2,
  rooms: 1,
};
const stay = {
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
    rooms: [
      {
        name: 'Double',
        rates: [
          {
            id: 'rat_fixture123',
            total_amount: '820.00',
            total_currency: 'GBP',
            expires_at: '2030-01-01T12:30:00Z',
            quantity_available: 1,
          },
        ],
      },
    ],
  },
};

async function fixture() {
  let time = Date.parse('2030-01-01T12:00:00Z');
  const now = () => time;
  const app = Fastify({ logger: false, trustProxy: false });
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  registerErrorHandler(app);
  await app.register(jwt, { secret: 'isolated-stays-test-key-not-for-production' });
  const fetchImpl = vi.fn(async () => Response.json({ data: { results: [stay] } }));
  const provider = createDuffelStaysSandboxProvider({
    token: 'duffel_test_fixture',
    fetchImpl,
    now,
  });
  const isActive = vi.fn(async () => true);
  const admitSearch = vi.fn(async () => true);
  await app.register(isolatedStaySearchRoutes, {
    provider,
    sessionRepository: { isActive },
    admitSearch,
    integrationTestOnly: true,
    now,
  });
  await app.ready();

  function headers(userId = 'user-a', sessionId = 'session-a') {
    return { authorization: `Bearer ${app.jwt.sign({ sub: userId, sid: sessionId })}` };
  }
  async function search() {
    return app.inject({ method: 'POST', url: '/search', headers: headers(), payload: input });
  }
  async function rates(reference, auth = headers()) {
    return app.inject({
      method: 'POST',
      url: '/rates',
      headers: auth,
      payload: { reference },
    });
  }
  return {
    app,
    fetchImpl,
    isActive,
    admitSearch,
    headers,
    search,
    rates,
    advance: (ms) => {
      time += ms;
    },
  };
}

describe('isolated accommodation search HTTP bridge', () => {
  it('refuses registration without explicit test-only approval', async () => {
    const app = Fastify();
    try {
      await expect(
        isolatedStaySearchRoutes(app, {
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

  it('integrates actual search and room-rate adapters without exposing raw provider IDs', async () => {
    const f = await fixture();
    try {
      const search = await f.search();
      expect(search.statusCode).toBe(200);
      const result = search.json().results[0];
      expect(result).toMatchObject({ name: 'Fixture hotel', mode: 'TEST', bookable: false });
      expect(result.reference).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(search.body).not.toContain('srr_fixture123');
      expect(search.headers['cache-control']).toBe('private, no-store');

      f.fetchImpl.mockResolvedValueOnce(Response.json({ data: stay }));
      const rates = await f.rates(result.reference);
      expect(rates.statusCode).toBe(200);
      expect(rates.json().roomOptions[0].rates[0]).toMatchObject({
        totalAmount: '820.00',
        bookable: false,
      });
      expect(rates.body).not.toContain('rat_fixture123');
      expect(rates.body).not.toContain('duffel_test_fixture');
      expect(rates.headers['cache-control']).toBe('private, no-store');
    } finally {
      await f.app.close();
    }
  });

  it('rejects another user, another session, forged references and expired references', async () => {
    const f = await fixture();
    try {
      const search = await f.search();
      const reference = search.json().results[0].reference;
      expect((await f.rates(reference, f.headers('user-b', 'session-a'))).statusCode).toBe(404);
      expect((await f.rates(reference, f.headers('user-a', 'session-b'))).statusCode).toBe(404);
      expect((await f.rates('x'.repeat(43))).statusCode).toBe(404);
      f.advance(300_001);
      expect((await f.rates(reference)).statusCode).toBe(404);
      expect(f.fetchImpl).toHaveBeenCalledOnce();
    } finally {
      await f.app.close();
    }
  });

  it('requires a current signed session and admission before upstream access', async () => {
    const f = await fixture();
    try {
      f.isActive.mockResolvedValueOnce(false);
      expect((await f.search()).statusCode).toBe(401);
      f.admitSearch.mockResolvedValueOnce(false);
      expect((await f.search()).statusCode).toBe(401);
      const subjectOnly = f.app.jwt.sign({ sub: 'user-a' });
      const response = await f.app.inject({
        method: 'POST',
        url: '/search',
        headers: { authorization: `Bearer ${subjectOnly}` },
        payload: input,
      });
      expect(response.statusCode).toBe(401);
      expect(f.fetchImpl).not.toHaveBeenCalled();
    } finally {
      await f.app.close();
    }
  });

  it('creates a quote only from an owned rate reference and consumes it before reuse', async () => {
    const f = await fixture();
    try {
      const search = await f.search();
      const searchReference = search.json().results[0].reference;
      f.fetchImpl.mockResolvedValueOnce(Response.json({ data: stay }));
      const rates = await f.rates(searchReference);
      const reference = rates.json().roomOptions[0].rates[0].reference;
      expect(reference).toMatch(/^[A-Za-z0-9_-]{43}$/);

      async function quote(ref, auth = f.headers()) {
        return f.app.inject({
          method: 'POST',
          url: '/quote',
          headers: auth,
          payload: { reference: ref },
        });
      }

      expect((await quote(searchReference)).statusCode).toBe(404);
      expect((await f.rates(reference)).statusCode).toBe(404);
      expect((await quote(reference, f.headers('user-b', 'session-a'))).statusCode).toBe(404);
      expect((await quote(reference, f.headers('user-a', 'session-b'))).statusCode).toBe(404);
      expect(f.fetchImpl).toHaveBeenCalledTimes(2);

      const rawRate = stay.accommodation.rooms[0].rates[0];
      f.fetchImpl.mockResolvedValueOnce(
        Response.json({
          data: {
            id: 'quo_fixture123',
            check_in_date: input.checkIn,
            check_out_date: input.checkOut,
            rooms: 1,
            guests: [{ type: 'adult' }, { type: 'adult' }],
            total_amount: '850.00',
            total_currency: 'GBP',
            tax_amount: '25.00',
            tax_currency: 'GBP',
            accommodation: {
              ...stay.accommodation,
              rooms: [{ name: 'Double', rates: [{ ...rawRate, total_amount: '850.00' }] }],
            },
          },
        }),
      );
      const responses = await Promise.all([quote(reference), quote(reference)]);
      expect(responses.map((response) => response.statusCode).sort()).toEqual([200, 404]);
      const success = responses.find((response) => response.statusCode === 200);
      expect(success?.json()).toMatchObject({
        mode: 'TEST',
        bookable: false,
        comparisonGroup: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
        propertyName: 'Fixture hotel',
        roomName: 'Double',
        priceStatus: 'QUOTED_TEST',
        totalAmount: '850.00',
        priceChanged: true,
        taxes: { amount: '25.00', currency: 'GBP' },
      });
      expect(success?.body).not.toContain('quo_fixture123');
      expect(success?.body).not.toContain('rat_fixture123');
      expect(f.fetchImpl).toHaveBeenCalledTimes(3);
      expect((await quote(reference)).statusCode).toBe(404);
    } finally {
      await f.app.close();
    }
  });
});
