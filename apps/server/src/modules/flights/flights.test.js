import Fastify from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import { describe, expect, it, vi } from 'vitest';

import { AuthenticationError } from '../../errors/app-error.js';
import { registerErrorHandler } from '../../errors/error-handler.js';
import { createDuffelSandboxProvider } from '../../integrations/flights/duffel-sandbox-provider.js';
import { isolatedFlightSearchRoutes } from './flights.routes.js';

const input = {
  origin: 'ARN',
  destination: 'LHR',
  departureDate: '2030-02-01',
  adults: 1,
};
const now = () => Date.parse('2030-01-01T12:00:00Z');

async function fixture() {
  const app = Fastify({ logger: false, trustProxy: false });
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  registerErrorHandler(app);
  const fetchImpl = vi.fn(async () =>
    Response.json({
      data: {
        live_mode: false,
        offers: [
          {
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
          },
        ],
      },
    }),
  );
  const provider = createDuffelSandboxProvider({
    token: 'duffel_test_fixture',
    fetchImpl,
    now,
  });
  const admitSearch = vi.fn(async () => true);
  await app.register(isolatedFlightSearchRoutes, {
    provider,
    async authenticate(request) {
      if (request.headers.authorization !== 'Bearer fixture') throw new AuthenticationError();
    },
    admitSearch,
    integrationTestOnly: true,
  });
  return { app, fetchImpl, admitSearch };
}

describe('isolated flight search HTTP integration', () => {
  it('refuses registration without the explicit test-only gate', async () => {
    const app = Fastify();
    try {
      await expect(
        isolatedFlightSearchRoutes(app, {
          provider: {},
          authenticate: async () => {},
          admitSearch: async () => false,
          integrationTestOnly: false,
        }),
      ).rejects.toThrow('explicit test-only registration');
    } finally {
      await app.close();
    }
  });

  it('requires authentication and admission before calling the sandbox provider', async () => {
    const f = await fixture();
    try {
      const unauthenticated = await f.app.inject({
        method: 'POST',
        url: '/search',
        payload: input,
      });
      expect(unauthenticated.statusCode).toBe(401);
      expect(unauthenticated.headers['cache-control']).toBe('private, no-store');
      expect(f.admitSearch).not.toHaveBeenCalled();
      f.admitSearch.mockResolvedValueOnce(false);
      const denied = await f.app.inject({
        method: 'POST',
        url: '/search',
        headers: { authorization: 'Bearer fixture' },
        payload: input,
      });
      expect(denied.statusCode).toBe(401);
      expect(f.fetchImpl).not.toHaveBeenCalled();
    } finally {
      await f.app.close();
    }
  });

  it('rejects unknown request fields before reaching the provider', async () => {
    const f = await fixture();
    try {
      const result = await f.app.inject({
        method: 'POST',
        url: '/search',
        headers: { authorization: 'Bearer fixture' },
        payload: { ...input, token: 'untrusted' },
      });
      expect(result.statusCode).toBe(400);
      expect(f.fetchImpl).not.toHaveBeenCalled();
    } finally {
      await f.app.close();
    }
  });

  it('integrates the actual sandbox adapter without presenting fares as bookable', async () => {
    const f = await fixture();
    try {
      const result = await f.app.inject({
        method: 'POST',
        url: '/search',
        headers: { authorization: 'Bearer fixture' },
        payload: input,
      });
      expect(result.statusCode).toBe(200);
      expect(result.headers['cache-control']).toBe('private, no-store');
      expect(result.json()).toMatchObject({
        provider: 'duffel',
        mode: 'TEST',
        bookable: false,
        offers: [{ offerId: 'off_fixture123', mode: 'TEST', bookable: false }],
      });
      expect(result.body).not.toContain('duffel_test_fixture');
      expect(f.fetchImpl).toHaveBeenCalledOnce();
    } finally {
      await f.app.close();
    }
  });
});
