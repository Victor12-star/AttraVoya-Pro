import cookie from '@fastify/cookie';
import Fastify from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import { describe, expect, it, vi } from 'vitest';

import { registerErrorHandler } from '../../errors/error-handler.js';
import { createPasswordResetService } from '../../security/password-reset-service.js';
import { isolatedPasswordResetRoutes } from './auth.isolated-reset.routes.js';

const EMAIL = 'traveller@example.test';
const TOKEN = 'a'.repeat(64);
const PASSWORD = 'StrongFixturePassword123!';

async function fixture() {
  const app = Fastify({ logger: false, trustProxy: false });
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  registerErrorHandler(app);
  await app.register(cookie);
  const admitRequest = vi.fn(async () => true);
  const admitSubmission = vi.fn(async () => true);
  const issueReset = vi.fn(
    async () =>
      /** @type {{email: string, resetToken: string} | null} */ ({
        email: EMAIL,
        resetToken: TOKEN,
      }),
  );
  const deliverReset = vi.fn(async () => {});
  const hashPassword = vi.fn(async () => 'fixture-hash');
  const resetPassword = vi.fn(async () => /** @type {any} */ ({ id: 'user-one' }));
  const service = createPasswordResetService({
    admitRequest,
    admitSubmission,
    issueReset,
    deliverReset,
    hashPassword,
    resetPassword,
  });
  await app.register(isolatedPasswordResetRoutes, {
    prefix: '/auth',
    service,
    env: { NODE_ENV: 'test' },
    integrationTestOnly: true,
  });
  return { app, admitRequest, admitSubmission, issueReset, deliverReset, resetPassword };
}

describe('isolated coordinated password reset HTTP routes', () => {
  it('refuses registration without explicit test-only authorization', async () => {
    const app = Fastify({ logger: false });
    try {
      await expect(
        isolatedPasswordResetRoutes(app, {
          service: {},
          env: { NODE_ENV: 'test' },
          integrationTestOnly: false,
        }),
      ).rejects.toThrow('explicit test-only registration');
      expect(app.hasRoute({ method: 'POST', url: '/forgot-password' })).toBe(false);
    } finally {
      await app.close();
    }
  });

  it('passes the server request and never exposes reset delivery material', async () => {
    const f = await fixture();
    try {
      const result = await f.app.inject({
        method: 'POST',
        url: '/auth/forgot-password',
        payload: { email: EMAIL },
        headers: { 'x-forwarded-for': '203.0.113.99' },
      });
      expect(result.statusCode).toBe(200);
      expect(result.headers['cache-control']).toBe('private, no-store');
      expect(Object.keys(result.json())).toEqual(['message']);
      expect(result.body).not.toContain(TOKEN);
      expect(result.body).not.toContain(EMAIL);
      expect(f.admitRequest).toHaveBeenCalledWith({
        email: EMAIL,
        request: expect.objectContaining({ raw: expect.anything() }),
      });
      expect(f.deliverReset).toHaveBeenCalledWith({ email: EMAIL, token: TOKEN });
      f.issueReset.mockResolvedValueOnce(null);
      const unknown = await f.app.inject({
        method: 'POST',
        url: '/auth/forgot-password',
        payload: { email: 'unknown@example.test' },
      });
      expect(unknown.statusCode).toBe(200);
      expect(unknown.json()).toEqual(result.json());
      expect(f.deliverReset).toHaveBeenCalledOnce();
    } finally {
      await f.app.close();
    }
  });

  it('rejects denied resets without clearing cookies or mutating passwords', async () => {
    const f = await fixture();
    try {
      f.admitSubmission.mockResolvedValueOnce(false);
      const result = await f.app.inject({
        method: 'POST',
        url: '/auth/reset-password',
        payload: { token: TOKEN, password: PASSWORD },
      });
      expect(result.statusCode).toBe(400);
      expect(result.headers['cache-control']).toBe('private, no-store');
      expect(result.headers['set-cookie']).toBeUndefined();
      expect(result.json().error.code).toBe('INVALID_OR_EXPIRED_TOKEN');
      expect(f.resetPassword).not.toHaveBeenCalled();
    } finally {
      await f.app.close();
    }
  });

  it('clears both browser session cookies only after a committed reset', async () => {
    const f = await fixture();
    try {
      const result = await f.app.inject({
        method: 'POST',
        url: '/auth/reset-password',
        payload: { token: TOKEN, password: PASSWORD },
      });
      expect(result.statusCode).toBe(200);
      expect(result.headers['cache-control']).toBe('private, no-store');
      expect(result.json()).toEqual({ message: 'Password updated. Please sign in again.' });
      expect(result.cookies).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'attravoya_access', value: '' }),
          expect.objectContaining({ name: 'attravoya_refresh', value: '' }),
        ]),
      );
      expect(f.resetPassword).toHaveBeenCalledOnce();
    } finally {
      await f.app.close();
    }
  });
});
