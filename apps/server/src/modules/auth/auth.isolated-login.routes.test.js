import cookie from '@fastify/cookie';
import Fastify from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import { describe, expect, it, vi } from 'vitest';

import { registerErrorHandler } from '../../errors/error-handler.js';
import { isolatedLoginRoutes } from './auth.isolated-login.routes.js';

const credentials = { email: 'admin@example.test', password: 'FixturePassword123' };
const challengeToken = 'a'.repeat(43);
const refreshToken = 'b'.repeat(64);

async function fixture() {
  const app = Fastify({ logger: false, trustProxy: false });
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  registerErrorHandler(app);
  await app.register(cookie);
  const begin = vi.fn(async () => /** @type {any} */ ({ decision: 'DENY' }));
  const login = vi.fn(async () => /** @type {any} */ ({ decision: 'DENY' }));
  const env = { NODE_ENV: 'test', JWT_ACCESS_TTL: '15m' };
  await app.register(isolatedLoginRoutes, {
    service: { begin, login },
    env,
    integrationTestOnly: true,
  });
  return { app, begin, login };
}

function issuedSession() {
  return {
    decision: 'ISSUED',
    accessToken: 'fixture-access-token',
    refreshToken,
    refreshExpiresAt: new Date(Date.now() + 60_000),
    passwordHash: 'private-fixture-hash',
  };
}

describe('isolated coordinated login HTTP routes', () => {
  it('refuses registration without the explicit test-only flag', async () => {
    const app = Fastify({ logger: false });
    try {
      await expect(
        isolatedLoginRoutes(app, {
          service: {},
          env: { NODE_ENV: 'test' },
          integrationTestOnly: false,
        }),
      ).rejects.toThrow('explicit test-only registration');
      expect(app.hasRoute({ method: 'POST', url: '/login' })).toBe(false);
    } finally {
      await app.close();
    }
  });

  it('returns only the pre-session challenge and never sets session cookies', async () => {
    const f = await fixture();
    try {
      const expiresAt = new Date(Date.now() + 60_000).toISOString();
      f.begin.mockResolvedValueOnce({
        decision: 'MFA_CHALLENGE',
        challengeToken,
        expiresAt,
        accessToken: 'must-not-leak',
      });
      const result = await f.app.inject({
        method: 'POST',
        url: '/login/begin',
        payload: credentials,
      });
      expect(result.statusCode).toBe(200);
      expect(result.headers['cache-control']).toBe('private, no-store');
      expect(result.headers['set-cookie']).toBeUndefined();
      expect(result.json()).toEqual({ decision: 'MFA_CHALLENGE', challengeToken, expiresAt });
      expect(f.begin).toHaveBeenCalledWith(
        credentials,
        expect.objectContaining({ raw: expect.anything() }),
      );
      expect(f.login).not.toHaveBeenCalled();
    } finally {
      await f.app.close();
    }
  });

  it('does not issue credentials when privileged enrollment is required', async () => {
    const f = await fixture();
    try {
      f.begin.mockResolvedValueOnce({ decision: 'ENROLLMENT_REQUIRED' });
      const result = await f.app.inject({
        method: 'POST',
        url: '/mobile/login/begin',
        payload: credentials,
      });
      expect(result.json()).toEqual({ decision: 'ENROLLMENT_REQUIRED' });
      expect(result.headers['set-cookie']).toBeUndefined();
      expect(f.login).not.toHaveBeenCalled();
    } finally {
      await f.app.close();
    }
  });

  it('denies both web and mobile login without setting cookies', async () => {
    const f = await fixture();
    try {
      for (const url of ['/login', '/mobile/login']) {
        const result = await f.app.inject({ method: 'POST', url, payload: credentials });
        expect(result.statusCode).toBe(401);
        expect(result.headers['cache-control']).toBe('private, no-store');
        expect(result.headers['set-cookie']).toBeUndefined();
        expect(result.json().error.code).toBe('INVALID_CREDENTIALS');
      }
    } finally {
      await f.app.close();
    }
  });

  it('validates paired proof fields and rejects client-provided session identity', async () => {
    const f = await fixture();
    try {
      for (const payload of [
        { ...credentials, challengeToken },
        { ...credentials, challengeToken, code: 'invalid' },
        { ...credentials, userId: 'untrusted' },
        { ...credentials, sessionId: 'untrusted' },
      ]) {
        const result = await f.app.inject({ method: 'POST', url: '/login', payload });
        expect(result.statusCode).toBe(400);
        expect(result.headers['set-cookie']).toBeUndefined();
      }
      expect(f.login).not.toHaveBeenCalled();
    } finally {
      await f.app.close();
    }
  });

  it('uses the existing HttpOnly cookie policy and hides the browser refresh token', async () => {
    const f = await fixture();
    try {
      f.login.mockResolvedValueOnce(issuedSession());
      const result = await f.app.inject({
        method: 'POST',
        url: '/login',
        payload: { ...credentials, challengeToken, code: '123456' },
      });
      expect(result.statusCode).toBe(200);
      expect(result.json()).toEqual({ accessToken: 'fixture-access-token' });
      expect(result.cookies).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'attravoya_access', httpOnly: true }),
          expect.objectContaining({
            name: 'attravoya_refresh',
            value: refreshToken,
            httpOnly: true,
          }),
        ]),
      );
      expect(f.login).toHaveBeenCalledWith(
        { credentials, challengeToken, code: '123456' },
        expect.objectContaining({ raw: expect.anything() }),
      );
    } finally {
      await f.app.close();
    }
  });

  it('returns only committed mobile session fields and never sets cookies', async () => {
    const f = await fixture();
    try {
      const session = issuedSession();
      f.login.mockResolvedValueOnce(session);
      const result = await f.app.inject({
        method: 'POST',
        url: '/mobile/login',
        payload: credentials,
      });
      expect(result.statusCode).toBe(200);
      expect(result.headers['set-cookie']).toBeUndefined();
      expect(result.json()).toEqual({
        accessToken: session.accessToken,
        refreshToken,
        refreshExpiresAt: session.refreshExpiresAt.toISOString(),
      });
    } finally {
      await f.app.close();
    }
  });

  it('fails closed on malformed session output', async () => {
    const f = await fixture();
    try {
      f.login.mockResolvedValueOnce({ ...issuedSession(), refreshExpiresAt: new Date(0) });
      const result = await f.app.inject({
        method: 'POST',
        url: '/login',
        payload: credentials,
      });
      expect(result.statusCode).toBe(401);
      expect(result.headers['set-cookie']).toBeUndefined();
    } finally {
      await f.app.close();
    }
  });
});
