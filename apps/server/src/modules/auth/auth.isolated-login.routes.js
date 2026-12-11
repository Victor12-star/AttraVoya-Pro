import { loginSchema } from '@attravoya/validation';
import { z } from 'zod';

import { AuthenticationError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';
import { setSessionCookies } from './auth.controller.js';

const RATE_LIMIT = Object.freeze({ max: 10, timeWindow: '1 minute' });
const completionSchema = z.union([
  loginSchema,
  loginSchema.extend({
    challengeToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
    code: z.string().regex(/^[0-9]{6}$/),
  }),
]);

function deny() {
  return new AuthenticationError('Invalid credentials or authentication proof.', {
    code: ERROR_CODES.INVALID_CREDENTIALS,
  });
}

/**
 * Test-only login HTTP boundary. Not registered by the live application.
 * Browser cookie issuance reuses the existing cookie policy.
 */
export async function isolatedLoginRoutes(app, { service, env, integrationTestOnly }) {
  if (process.env.NODE_ENV !== 'test' || integrationTestOnly !== true || env?.NODE_ENV !== 'test') {
    throw new Error('Isolated login routes require explicit test-only registration.');
  }
  if (typeof service?.begin !== 'function' || typeof service?.login !== 'function') {
    throw new TypeError('Coordinated login dependencies are required.');
  }

  async function noStore(_request, reply) {
    reply.header('Cache-Control', 'private, no-store');
  }

  async function begin(request, reply) {
    const { email, password } = request.body;
    const result = await service.begin({ email, password }, request);
    if (result?.decision === 'MFA_CHALLENGE') {
      if (
        typeof result.challengeToken !== 'string' ||
        !/^[A-Za-z0-9_-]{43}$/.test(result.challengeToken) ||
        typeof result.expiresAt !== 'string' ||
        !Number.isFinite(Date.parse(result.expiresAt)) ||
        Date.parse(result.expiresAt) <= Date.now()
      ) {
        throw deny();
      }
      return reply.send({
        decision: 'MFA_CHALLENGE',
        challengeToken: result.challengeToken,
        expiresAt: result.expiresAt,
      });
    }
    if (['PASSWORD_VERIFIED', 'ENROLLMENT_REQUIRED'].includes(result?.decision)) {
      return reply.send({ decision: result.decision });
    }
    throw deny();
  }

  function complete(mobile) {
    return async (request, reply) => {
      const { email, password, challengeToken, code } = request.body;
      const result = await service.login(
        { credentials: { email, password }, challengeToken, code },
        request,
      );
      if (
        result?.decision !== 'ISSUED' ||
        typeof result.accessToken !== 'string' ||
        !result.accessToken.trim() ||
        typeof result.refreshToken !== 'string' ||
        !/^[A-Za-z0-9_-]{64}$/.test(result.refreshToken) ||
        !(result.refreshExpiresAt instanceof Date) ||
        !Number.isFinite(result.refreshExpiresAt.getTime()) ||
        result.refreshExpiresAt.getTime() <= Date.now()
      ) {
        throw deny();
      }
      const session = {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        refreshExpiresAt: result.refreshExpiresAt,
      };
      if (mobile) {
        return reply.send({
          accessToken: session.accessToken,
          refreshToken: session.refreshToken,
          refreshExpiresAt: session.refreshExpiresAt.toISOString(),
        });
      }
      setSessionCookies(reply, session, env);
      return reply.send({ accessToken: session.accessToken });
    };
  }

  for (const prefix of ['', '/mobile']) {
    app.post(`${prefix}/login/begin`, {
      onRequest: [noStore],
      schema: { body: loginSchema },
      config: { rateLimit: RATE_LIMIT },
      handler: begin,
    });
    app.post(`${prefix}/login`, {
      onRequest: [noStore],
      schema: { body: completionSchema },
      config: { rateLimit: RATE_LIMIT },
      handler: complete(prefix === '/mobile'),
    });
  }
}
