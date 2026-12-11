import { ValidationError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';
import { clearSessionCookies } from './auth.controller.js';
import { authSchemas } from './auth.schema.js';

const RESET_MESSAGE =
  'If an account exists for that email, password-reset instructions will be sent.';
const RATE_LIMIT = Object.freeze({ max: 5, timeWindow: '15 minutes' });

/**
 * Isolated HTTP adapter for coordinated reset security. Not registered by
 * buildApp or the existing auth plugin. Test-only until acceptance is complete.
 */
export async function isolatedPasswordResetRoutes(app, { service, env, integrationTestOnly }) {
  if (process.env.NODE_ENV !== 'test' || integrationTestOnly !== true || env?.NODE_ENV !== 'test') {
    throw new Error('Isolated reset routes require explicit test-only registration.');
  }
  if (typeof service?.requestReset !== 'function' || typeof service?.submitReset !== 'function') {
    throw new TypeError('Coordinated reset service is required.');
  }

  async function noStore(_request, reply) {
    reply.header('Cache-Control', 'private, no-store');
  }

  app.post('/forgot-password', {
    onRequest: [noStore],
    schema: authSchemas.forgotPassword,
    config: { rateLimit: RATE_LIMIT },
    async handler(request, reply) {
      // Supply the real server-owned request separately; never spread the body.
      await service.requestReset({ request, email: request.body.email });
      return reply.send({ message: RESET_MESSAGE });
    },
  });

  app.post('/reset-password', {
    onRequest: [noStore],
    schema: authSchemas.resetPassword,
    config: { rateLimit: RATE_LIMIT },
    async handler(request, reply) {
      const completed = await service.submitReset({
        request,
        token: request.body.token,
        password: request.body.password,
      });
      if (completed !== true) {
        throw new ValidationError('This password-reset link is invalid or has expired.', {
          code: ERROR_CODES.INVALID_OR_EXPIRED_TOKEN,
        });
      }
      clearSessionCookies(reply, env);
      return reply.send({ message: 'Password updated. Please sign in again.' });
    },
  });
}
