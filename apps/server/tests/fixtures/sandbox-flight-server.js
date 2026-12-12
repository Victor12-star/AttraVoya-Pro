import jwt from '@fastify/jwt';
import Fastify from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';

import { registerErrorHandler } from '../../src/errors/error-handler.js';
import { createDuffelSandboxProvider } from '../../src/integrations/flights/duffel-sandbox-provider.js';
import { isolatedFlightReviewRoutes } from '../../src/modules/flights/flights.isolated-review.routes.js';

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
  await app.register(isolatedFlightReviewRoutes, {
    prefix: '/api/sandbox/flights',
    provider,
    sessionRepository: { isActive: async () => valid },
    admitSearch: async () => true,
    integrationTestOnly: true,
    now: () => now,
  });
  const origin = await app.listen({ host: '127.0.0.1', port: 0 });
  return {
    origin,
    close: () => app.close(),
    revoke: () => {
      valid = false;
    },
    calls: () => calls,
    accessToken: app.jwt.sign({ sub: 'user-a', sid: 'session-a' }),
  };
}
