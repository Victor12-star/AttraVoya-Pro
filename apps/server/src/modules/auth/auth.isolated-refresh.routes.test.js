import cookie from '@fastify/cookie';
import Fastify from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import { describe, expect, it, vi } from 'vitest';

import { registerErrorHandler } from '../../errors/error-handler.js';
import { isolatedRefreshRoutes } from './auth.isolated-refresh.routes.js';

const currentToken = 'a'.repeat(64);
const nextToken = 'b'.repeat(64);
const browserCookie = { cookie: `attravoya_refresh=${currentToken}` };

async function fixture() {
  const app = Fastify({ logger: false, trustProxy: false });
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  registerErrorHandler(app);
  await app.register(cookie);
  const refresh = vi.fn(async () => /** @type {any} */ ({ decision: 'DENY' }));
  await app.register(isolatedRefreshRoutes, {
    service: { refresh },
    env: { NODE_ENV: 'test', JWT_ACCESS_TTL: '15m' },
    integrationTestOnly: true,
  });
  return { app, refresh };
}

function issuedSession() {
  return {
    decision: 'ISSUED',
    accessToken: 'fixture-access-token',
    refreshToken: nextToken,
    refreshExpiresAt: new Date(Date.now() + 60_000),
    refreshTokenHash: 'private-fixture-hash',
  };
}

describe('isolated coordinated refresh HTTP routes', () => {
  it('refuses registration without the explicit test-only flag', async () => {
    const app = Fastify({ logger: false });
    try {
      await expect(
        isolatedRefreshRoutes(app, {
          service: {},
          env: { NODE_ENV: 'test' },
          integrationTestOnly: false,
        }),
      ).rejects.toThrow('explicit test-only registration');
      expect(app.hasRoute({ method: 'POST', url: '/refresh' })).toBe(false);
    } finally {
      await app.close();
    }
  });

  it('rotates a browser cookie without exposing refresh material in the response body', async () => {
    const f = await fixture();
    try {
      f.refresh.mockResolvedValueOnce(issuedSession());
      const result = await f.app.inject({
        method: 'POST',
        url: '/refresh',
        headers: browserCookie,
      });
      expect(result.statusCode).toBe(200);
      expect(result.headers['cache-control']).toBe('private, no-store');
      expect(result.json()).toEqual({ accessToken: 'fixture-access-token' });
      expect(result.cookies).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'attravoya_access', httpOnly: true }),
          expect.objectContaining({
            name: 'attravoya_refresh',
            value: nextToken,
            httpOnly: true,
          }),
        ]),
      );
      expect(f.refresh).toHaveBeenCalledOnce();
      expect(f.refresh).toHaveBeenCalledWith(currentToken);
    } finally {
      await f.app.close();
    }
  });

  it('rotates mobile credentials without using or setting browser cookies', async () => {
    const f = await fixture();
    try {
      const session = issuedSession();
      f.refresh.mockResolvedValueOnce(session);
      const result = await f.app.inject({
        method: 'POST',
        url: '/mobile/refresh',
        headers: { cookie: `attravoya_refresh=${'c'.repeat(64)}` },
        payload: { refreshToken: currentToken },
      });
      expect(result.statusCode).toBe(200);
      expect(result.headers['cache-control']).toBe('private, no-store');
      expect(result.headers['set-cookie']).toBeUndefined();
      expect(result.json()).toEqual({
        accessToken: session.accessToken,
        refreshToken: nextToken,
        refreshExpiresAt: session.refreshExpiresAt.toISOString(),
      });
      expect(f.refresh).toHaveBeenCalledOnce();
      expect(f.refresh).toHaveBeenCalledWith(currentToken);
    } finally {
      await f.app.close();
    }
  });

  it('rejects credentials supplied through the wrong transport or untrusted fields', async () => {
    const f = await fixture();
    try {
      for (const input of [
        { url: '/refresh', payload: { refreshToken: currentToken } },
        { url: '/mobile/refresh', headers: browserCookie, payload: {} },
        { url: '/mobile/refresh', payload: { refreshToken: currentToken, userId: 'untrusted' } },
        { url: '/mobile/refresh', payload: { refreshToken: 'invalid' } },
      ]) {
        const result = await f.app.inject({ method: 'POST', ...input });
        expect(result.statusCode).toBe(400);
        expect(result.headers['set-cookie']).toBeUndefined();
      }
      const missing = await f.app.inject({ method: 'POST', url: '/refresh' });
      expect(missing.statusCode).toBe(401);
      expect(f.refresh).not.toHaveBeenCalled();
    } finally {
      await f.app.close();
    }
  });

  it('accepts an empty browser body but rejects extra fields even with a valid cookie', async () => {
    const f = await fixture();
    try {
      const rejected = await f.app.inject({
        method: 'POST',
        url: '/refresh',
        headers: browserCookie,
        payload: { refreshToken: nextToken },
      });
      expect(rejected.statusCode).toBe(400);
      expect(rejected.headers['set-cookie']).toBeUndefined();
      expect(f.refresh).not.toHaveBeenCalled();

      f.refresh.mockResolvedValueOnce(issuedSession());
      const accepted = await f.app.inject({
        method: 'POST',
        url: '/refresh',
        headers: browserCookie,
        payload: {},
      });
      expect(accepted.statusCode).toBe(200);
      expect(accepted.json()).toEqual({ accessToken: 'fixture-access-token' });
      expect(f.refresh).toHaveBeenCalledOnce();
      expect(f.refresh).toHaveBeenCalledWith(currentToken);
    } finally {
      await f.app.close();
    }
  });

  it('does not replace or clear browser cookies when rotation is denied', async () => {
    const f = await fixture();
    try {
      const result = await f.app.inject({
        method: 'POST',
        url: '/refresh',
        headers: browserCookie,
      });
      expect(result.statusCode).toBe(401);
      expect(result.headers['cache-control']).toBe('private, no-store');
      expect(result.headers['set-cookie']).toBeUndefined();
      expect(f.refresh).toHaveBeenCalledOnce();
      expect(f.refresh).toHaveBeenCalledWith(currentToken);
    } finally {
      await f.app.close();
    }
  });

  it('fails closed on unchanged, malformed or expired replacement credentials', async () => {
    const f = await fixture();
    try {
      for (const session of [
        { ...issuedSession(), refreshToken: currentToken },
        { ...issuedSession(), refreshToken: 'invalid' },
        { ...issuedSession(), refreshExpiresAt: new Date(0) },
      ]) {
        f.refresh.mockResolvedValueOnce(session);
        const result = await f.app.inject({
          method: 'POST',
          url: '/mobile/refresh',
          payload: { refreshToken: currentToken },
        });
        expect(result.statusCode).toBe(401);
        expect(result.headers['set-cookie']).toBeUndefined();
        expect(result.json()).not.toHaveProperty('refreshToken');
      }
    } finally {
      await f.app.close();
    }
  });
  it('does not overwrite replacement cookies when a concurrent refresh loses', async () => {
    const f = await fixture();
    try {
      // Model the database service allowing exactly one committed rotation.
      f.refresh.mockResolvedValueOnce(issuedSession());
      const responses = await Promise.all(
        Array.from({ length: 2 }, () =>
          f.app.inject({ method: 'POST', url: '/refresh', headers: browserCookie }),
        ),
      );
      const winner = responses.find((response) => response.statusCode === 200);
      const loser = responses.find((response) => response.statusCode === 401);
      if (!winner || !loser) throw new Error('Expected one successful rotation.');
      expect(winner.cookies).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'attravoya_refresh', value: nextToken }),
        ]),
      );
      expect(loser.headers['set-cookie']).toBeUndefined();
      expect(loser.headers['cache-control']).toBe('private, no-store');
      expect(f.refresh).toHaveBeenCalledTimes(2);
      expect(f.refresh).toHaveBeenNthCalledWith(1, currentToken);
      expect(f.refresh).toHaveBeenNthCalledWith(2, currentToken);
    } finally {
      await f.app.close();
    }
  });

  it('does not expose session credentials or private details on service failure', async () => {
    const f = await fixture();
    try {
      f.refresh.mockRejectedValueOnce(new Error('private database fixture details'));
      const result = await f.app.inject({
        method: 'POST',
        url: '/refresh',
        headers: browserCookie,
      });
      expect(result.statusCode).toBe(500);
      expect(result.headers['cache-control']).toBe('private, no-store');
      expect(result.headers['set-cookie']).toBeUndefined();
      expect(result.body).not.toContain('private database fixture details');
      expect(result.json()).not.toHaveProperty('accessToken');
      expect(result.json()).not.toHaveProperty('refreshToken');
    } finally {
      await f.app.close();
    }
  });
});
