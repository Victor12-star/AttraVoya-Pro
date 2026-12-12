import jwt from '@fastify/jwt';
import Fastify from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';

import { createDuffelStaysSandboxProvider } from '../../src/integrations/accommodation/duffel-stays-sandbox-provider.js';
import { isolatedStaySearchRoutes } from '../../src/modules/accommodation/accommodation.isolated-search.routes.js';
import { registerErrorHandler } from '../../src/errors/error-handler.js';
import { createDuffelSandboxProvider } from '../../src/integrations/flights/duffel-sandbox-provider.js';
import { createSandboxItinerary } from '../../src/modules/trips/sandbox-itinerary.js';
import { isolatedFlightReviewRoutes } from '../../src/modules/flights/flights.isolated-review.routes.js';

const stay = {
  id: 'srr_fixture123',
  check_in_date: '2030-02-01',
  check_out_date: '2030-02-05',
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

export async function sandboxFlightServer(now, bags = false) {
  const app = Fastify({ logger: false });
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  registerErrorHandler(app);
  await app.register(jwt, { secret: 'fictional-integration-test-session-key' });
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
            id: 'seg_one',
            origin: { iata_code: 'ARN' },
            destination: { iata_code: 'LHR' },
            operating_carrier: { name: 'Test airline' },
            departing_at: '2030-02-01T10:00:00',
            arriving_at: '2030-02-01T12:00:00',
          },
        ],
      },
    ],
  };
  const refreshed = bags
    ? {
        ...offer,
        passengers: [{ id: 'pas_one' }],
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
      }
    : offer;
  let valid = true;
  let calls = 0;
  const provider = createDuffelSandboxProvider({
    token: 'duffel_test_fixture',
    now: () => now,
    fetchImpl: async () => {
      calls += 1;
      return Response.json({
        data: calls === 1 ? { live_mode: false, offers: [offer] } : refreshed,
      });
    },
  });
  const saved = [];
  let sequence = 0;
  function matches(row, where) {
    return (
      row.tripId === where.tripId &&
      row.provider === where.provider &&
      where.category.in.includes(row.category) &&
      (!where.id || (row.id === where.id && row.updatedAt.getTime() === where.updatedAt.getTime()))
    );
  }
  const tripClient = {
    trip: {
      findFirst: async ({ where }) =>
        where.id === 'trip-test' && where.userId === 'user-a'
          ? {
              id: 'trip-test',
              userId: 'user-a',
              startDate: new Date('2030-02-01'),
              endDate: new Date('2030-02-05'),
              budgetCurrency: { code: 'GBP' },
              budgetLimit: '2000.00',
              budgetPlans: [{ reserveAmount: '200.00' }],
              expenses: [],
              items: saved,
            }
          : null,
    },
    tripItem: {
      findMany: async ({ where }) => saved.filter((row) => matches(row, where)),
      findFirst: async ({ where }) => saved.find((row) => matches(row, where)),
      updateMany: async ({ where, data }) => {
        const row = saved.find((item) => matches(item, where));
        if (row) Object.assign(row, data);
        return { count: row ? 1 : 0 };
      },
      deleteMany: async ({ where }) => {
        const index = saved.findIndex((row) => matches(row, where));
        if (index >= 0) saved.splice(index, 1);
        return { count: index >= 0 ? 1 : 0 };
      },
      createMany: async ({ data }) => {
        for (const row of data) {
          saved.push({ ...row, id: String(++sequence), updatedAt: new Date(now) });
        }
        return { count: data.length };
      },
    },
    $transaction: async (run) => run(tripClient),
  };
  const itinerary = createSandboxItinerary(tripClient, () => now);
  await app.register(isolatedFlightReviewRoutes, {
    tripClient,
    prefix: '/api/sandbox/flights',
    provider,
    sessionRepository: { isActive: async () => valid },
    admitSearch: async () => true,
    integrationTestOnly: true,
    itinerary,
    now: () => now,
  });
  let stayCalls = 0;
  let revokeOnQuote = false;
  const stays = createDuffelStaysSandboxProvider({
    token: 'duffel_test_fixture',
    now: () => now,
    fetchImpl: async () => {
      stayCalls++;
      if (stayCalls === 1) return Response.json({ data: { results: [stay] } });
      if (stayCalls === 2) return Response.json({ data: stay });
      if (revokeOnQuote) valid = false;
      return Response.json({
        data: {
          id: 'quo_fixture123',
          check_in_date: stay.check_in_date,
          check_out_date: stay.check_out_date,
          rooms: 1,
          guests: [{ type: 'adult' }],
          total_amount: '850.00',
          total_currency: 'GBP',
          tax_amount: '25.00',
          tax_currency: 'GBP',
          accommodation: {
            ...stay.accommodation,
            rooms: [
              {
                name: 'Double',
                rates: [{ ...stay.accommodation.rooms[0].rates[0], total_amount: '850.00' }],
              },
            ],
          },
        },
      });
    },
  });
  await app.register(isolatedStaySearchRoutes, {
    prefix: '/api/sandbox/stays',
    provider: stays,
    sessionRepository: { isActive: async () => valid },
    admitSearch: async () => true,
    integrationTestOnly: true,
    itinerary,
    now: () => now,
  });
  const origin = await app.listen({ host: '127.0.0.1', port: 0 });
  return {
    origin,
    saved,
    stayCalls: () => stayCalls,
    revokeOnQuote: () => {
      revokeOnQuote = true;
    },
    close: () => app.close(),
    revoke: () => {
      valid = false;
    },
    calls: () => calls,
    accessToken: app.jwt.sign({ sub: 'user-a', sid: 'session-a' }),
  };
}
