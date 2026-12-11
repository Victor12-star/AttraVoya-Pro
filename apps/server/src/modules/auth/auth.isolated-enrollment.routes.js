import { z } from 'zod';

import { AuthenticationError, AuthorizationError } from '../../errors/app-error.js';
import { createSessionBoundIdentity } from '../../hooks/session-bound-identity.js';
import { clearSessionCookies } from './auth.controller.js';

const RATE_LIMIT = Object.freeze({ max: 5, timeWindow: '15 minutes' });
const prepareSchema = z.object({ password: z.string().min(1).max(128) }).strict();
const confirmSchema = z.object({ code: z.string().regex(/^[0-9]{6}$/) }).strict();
const RECOVERY_GROUP = /^[A-Z2-7]{4}$/;

function validRecoveryCode(code) {
  if (typeof code !== 'string' || code.length !== 39) return false;
  const groups = code.split('-');
  return groups.length === 8 && groups.every((group) => RECOVERY_GROUP.test(group));
}

function denied() {
  return new AuthorizationError('MFA enrollment is unavailable.');
}

/**
 * Test-only enrollment routes. Require a verified existing session and trusted
 * network admission. The coordinated service rechecks role, password, session
 * and pending enrollment ownership under the account lock.
 * Does not implement first-time privileged enrollment bootstrap.
 */
export async function isolatedEnrollmentRoutes(
  app,
  { service, sessionRepository, admitSource, env, integrationTestOnly },
) {
  if (process.env.NODE_ENV !== 'test' || env?.NODE_ENV !== 'test' || integrationTestOnly !== true) {
    throw new Error('Isolated enrollment routes require explicit test-only registration.');
  }
  if (
    typeof service?.prepare !== 'function' ||
    typeof service?.confirm !== 'function' ||
    typeof admitSource !== 'function'
  ) {
    throw new TypeError('Coordinated enrollment dependencies are required.');
  }
  const verifyIdentity = createSessionBoundIdentity({ sessionRepository });

  async function noStore(_request, reply) {
    reply.header('Cache-Control', 'private, no-store');
  }

  async function authenticate(request) {
    if ((await admitSource(request)) !== true) throw new AuthenticationError();
    return verifyIdentity(request);
  }

  app.post('/mfa/enrollment/prepare', {
    onRequest: [noStore],
    schema: { body: prepareSchema },
    config: { rateLimit: RATE_LIMIT },
    async handler(request, reply) {
      const identity = await authenticate(request);
      let result;
      try {
        result = await service.prepare({ ...identity, password: request.body.password });
      } catch {
        throw denied();
      }
      if (
        typeof result?.provisioningUri !== 'string' ||
        !result.provisioningUri.startsWith('otpauth://totp/') ||
        result.provisioningUri.length > 2048 ||
        typeof result.expiresAt !== 'string' ||
        !Number.isFinite(Date.parse(result.expiresAt)) ||
        Date.parse(result.expiresAt) <= Date.now()
      ) {
        throw denied();
      }
      return reply.send({ provisioningUri: result.provisioningUri, expiresAt: result.expiresAt });
    },
  });

  app.post('/mfa/enrollment/confirm', {
    onRequest: [noStore],
    schema: { body: confirmSchema },
    config: { rateLimit: RATE_LIMIT },
    async handler(request, reply) {
      const identity = await authenticate(request);
      let result;
      try {
        result = await service.confirm({ ...identity, code: request.body.code });
      } catch {
        throw denied();
      }
      const codes = result?.recoveryCodes;
      if (
        !Array.isArray(codes) ||
        codes.length !== 10 ||
        new Set(codes).size !== 10 ||
        !codes.every(validRecoveryCode)
      ) {
        throw denied();
      }
      // Confirmation revokes every existing session, including the caller.
      clearSessionCookies(reply, env);
      return reply.send({ recoveryCodes: codes });
    },
  });
}
