import { z } from 'zod';

import { AuthenticationError, ValidationError } from '../../errors/app-error.js';
import { AUTH_COOKIES } from './auth.contracts.js';
import { setSessionCookies } from './auth.controller.js';

const RATE_LIMIT = Object.freeze({ max: 30, timeWindow: '1 minute' });
const REFRESH_PATTERN = /^[A-Za-z0-9_-]{64}$/;
const mobileRefreshSchema = z.object({ refreshToken: z.string().regex(REFRESH_PATTERN) }).strict();
const webRefreshSchema = z.object({}).strict();

/**
 * Isolated HTTP adapter for committed refresh rotation. Not registered by
 * the live application. Web and mobile credential transports never fall back
 * to one another; the coordinated service selects the assurance policy.
 */
export async function isolatedRefreshRoutes(app, { service, env, integrationTestOnly }) {
  if (process.env.NODE_ENV !== 'test' || integrationTestOnly !== true || env?.NODE_ENV !== 'test') {
    throw new Error('Isolated refresh routes require explicit test-only registration.');
  }
  if (typeof service?.refresh !== 'function') {
    throw new TypeError('Coordinated refresh service is required.');
  }

  async function noStore(_request, reply) {
    reply.header('Cache-Control', 'private, no-store');
  }

  function complete(mobile) {
    return async (request, reply) => {
      // Fastify may represent an absent request body as null rather than undefined.
      // Validate only a supplied body; browser credentials must come from cookies.
      if (!mobile && request.body != null && !webRefreshSchema.safeParse(request.body).success) {
        throw new ValidationError();
      }
      const cookieToken = request.cookies?.[AUTH_COOKIES.REFRESH];
      const currentToken = mobile ? request.body.refreshToken : cookieToken;
      if (typeof currentToken !== 'string' || !REFRESH_PATTERN.test(currentToken)) {
        throw new AuthenticationError();
      }
      const result = await service.refresh(currentToken);
      if (
        result?.decision !== 'ISSUED' ||
        typeof result.accessToken !== 'string' ||
        !result.accessToken.trim() ||
        typeof result.refreshToken !== 'string' ||
        !REFRESH_PATTERN.test(result.refreshToken) ||
        result.refreshToken === currentToken ||
        !(result.refreshExpiresAt instanceof Date) ||
        !Number.isFinite(result.refreshExpiresAt.getTime()) ||
        result.refreshExpiresAt.getTime() <= Date.now()
      ) {
        // Do not clear cookies on denial: a concurrent successful rotation
        // may already have returned a valid replacement cookie.
        throw new AuthenticationError();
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

  app.post('/refresh', {
    onRequest: [noStore],
    config: { rateLimit: RATE_LIMIT },
    handler: complete(false),
  });
  app.post('/mobile/refresh', {
    onRequest: [noStore],
    schema: { body: mobileRefreshSchema },
    config: { rateLimit: RATE_LIMIT },
    handler: complete(true),
  });
}
