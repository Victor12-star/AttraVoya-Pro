import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import Fastify from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import { describe, expect, it, vi } from 'vitest';

import { registerErrorHandler } from '../../errors/error-handler.js';
import { isolatedEnrollmentRoutes } from './auth.isolated-enrollment.routes.js';

const identity = { userId: 'fixture-user', sessionId: 'fixture-session' };
const prepareUrl = '/mfa/enrollment/prepare';
const confirmUrl = '/mfa/enrollment/confirm';
const password = 'FixturePassword123';
const recoveryCodes = 'ABCDEFGHIJ'
  .split('')
  .map((letter) => `${letter.repeat(4)}-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA`);

async function fixture() {
  const app = Fastify({ logger: false, trustProxy: false });
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  registerErrorHandler(app);
  await app.register(cookie);
  await app.register(jwt, {
    secret: 'isolated-enrollment-test-key-not-for-production',
    sign: { iss: 'fixture-issuer', aud: 'fixture-audience', expiresIn: '5m' },
    verify: { allowedIss: 'fixture-issuer', allowedAud: 'fixture-audience' },
  });
  const isActive = vi.fn(async () => true);
  const admitSource = vi.fn(async () => true);
  const prepare = vi.fn(async () => /** @type {any} */ ({}));
  const confirm = vi.fn(async () => /** @type {any} */ ({}));
  await app.register(isolatedEnrollmentRoutes, {
    service: { prepare, confirm },
    sessionRepository: { isActive },
    admitSource,
    env: { NODE_ENV: 'test' },
    integrationTestOnly: true,
  });
  await app.ready();
  const token = app.jwt.sign({ sub: identity.userId, sid: identity.sessionId });
  return {
    app,
    isActive,
    admitSource,
    prepare,
    confirm,
    headers: { authorization: `Bearer ${token}` },
  };
}

describe('isolated session-bound enrollment routes', () => {
  it('refuses registration outside explicit test mode', async () => {
    const app = Fastify({ logger: false });
    try {
      await expect(
        isolatedEnrollmentRoutes(app, {
          service: {},
          sessionRepository: {},
          admitSource: async () => true,
          env: { NODE_ENV: 'test' },
          integrationTestOnly: false,
        }),
      ).rejects.toThrow('explicit test-only registration');
    } finally {
      await app.close();
    }
  });

  it('requires a valid signed token with a session identity', async () => {
    const f = await fixture();
    try {
      const subjectOnly = f.app.jwt.sign({ sub: identity.userId });
      for (const token of ['invalid-token', subjectOnly]) {
        const result = await f.app.inject({
          method: 'POST',
          url: prepareUrl,
          headers: { authorization: `Bearer ${token}` },
          payload: { password },
        });
        expect(result.statusCode).toBe(401);
        expect(result.headers['cache-control']).toBe('private, no-store');
      }
      expect(f.isActive).not.toHaveBeenCalled();
      expect(f.prepare).not.toHaveBeenCalled();
    } finally {
      await f.app.close();
    }
  });

  it('denies inactive sessions and denied network admission', async () => {
    const f = await fixture();
    try {
      f.isActive.mockResolvedValueOnce(false);
      const input = {
        method: 'POST',
        url: prepareUrl,
        headers: f.headers,
        payload: { password },
      };
      expect((await f.app.inject({ ...input, method: 'POST' })).statusCode).toBe(401);
      f.admitSource.mockResolvedValueOnce(false);
      expect((await f.app.inject({ ...input, method: 'POST' })).statusCode).toBe(401);
      expect(f.isActive).toHaveBeenCalledOnce();
      expect(f.prepare).not.toHaveBeenCalled();
    } finally {
      await f.app.close();
    }
  });

  it('rejects identity fields supplied by the client', async () => {
    const f = await fixture();
    try {
      const result = await f.app.inject({
        method: 'POST',
        url: prepareUrl,
        headers: f.headers,
        payload: { password, sessionId: 'untrusted' },
      });
      expect(result.statusCode).toBe(400);
      expect(f.prepare).not.toHaveBeenCalled();
    } finally {
      await f.app.close();
    }
  });

  it('returns only provisioning material after trusted session admission', async () => {
    const f = await fixture();
    try {
      const provisioningUri = 'otpauth://totp/Fixture?secret=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
      const expiresAt = new Date(Date.now() + 60_000).toISOString();
      f.prepare.mockResolvedValueOnce({ provisioningUri, expiresAt, passwordHash: 'private' });
      const result = await f.app.inject({
        method: 'POST',
        url: prepareUrl,
        headers: f.headers,
        payload: { password },
      });
      expect(result.statusCode).toBe(200);
      expect(result.json()).toEqual({ provisioningUri, expiresAt });
      expect(result.headers['cache-control']).toBe('private, no-store');
      expect(result.headers['set-cookie']).toBeUndefined();
      expect(f.isActive).toHaveBeenCalledWith(identity);
      expect(f.admitSource).toHaveBeenCalledWith(
        expect.objectContaining({ raw: expect.anything() }),
      );
      expect(f.prepare).toHaveBeenCalledWith({ ...identity, password });
    } finally {
      await f.app.close();
    }
  });

  it('returns recovery codes once and clears browser credentials after confirmation', async () => {
    const f = await fixture();
    try {
      f.confirm.mockResolvedValueOnce({ recoveryCodes, accessToken: 'must-not-leak' });
      const result = await f.app.inject({
        method: 'POST',
        url: confirmUrl,
        headers: f.headers,
        payload: { code: '123456' },
      });
      expect(result.statusCode).toBe(200);
      expect(result.json()).toEqual({ recoveryCodes });
      expect(result.headers['cache-control']).toBe('private, no-store');
      expect(result.cookies).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'attravoya_access', value: '' }),
          expect.objectContaining({ name: 'attravoya_refresh', value: '' }),
        ]),
      );
      expect(f.confirm).toHaveBeenCalledWith({ ...identity, code: '123456' });
    } finally {
      await f.app.close();
    }
  });

  it('fails closed without leaking private enrollment errors', async () => {
    const f = await fixture();
    try {
      f.confirm.mockRejectedValueOnce(new Error('private database fixture details'));
      const result = await f.app.inject({
        method: 'POST',
        url: confirmUrl,
        headers: f.headers,
        payload: { code: '123456' },
      });
      expect(result.statusCode).toBe(403);
      expect(result.body).not.toContain('private database fixture details');
      expect(result.headers['set-cookie']).toBeUndefined();
      expect(result.headers['cache-control']).toBe('private, no-store');
    } finally {
      await f.app.close();
    }
  });

  it('rejects duplicate or malformed recovery material', async () => {
    const f = await fixture();
    try {
      f.confirm.mockResolvedValueOnce({ recoveryCodes: Array(10).fill(recoveryCodes[0]) });
      const result = await f.app.inject({
        method: 'POST',
        url: confirmUrl,
        headers: f.headers,
        payload: { code: '123456' },
      });
      expect(result.statusCode).toBe(403);
      expect(result.headers['set-cookie']).toBeUndefined();
      expect(result.json()).not.toHaveProperty('recoveryCodes');
    } finally {
      await f.app.close();
    }
  });
});
