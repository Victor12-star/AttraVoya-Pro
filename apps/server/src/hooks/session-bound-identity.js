import { AuthenticationError } from '../errors/app-error.js';
import { readSessionTokenIdentity } from '../security/mfa-session-token-claims.js';

/**
 * Inactive session-bound identity adapter. The Fastify JWT verifier must be
 * configured with the approved issuer, audience, key and algorithm.
 */
export function createSessionBoundIdentity({ sessionRepository }) {
  if (typeof sessionRepository?.isActive !== 'function') {
    throw new TypeError('Access session repository is required.');
  }

  return async function verifySessionIdentity(request) {
    let payload;
    try {
      payload = await request.jwtVerify();
    } catch {
      throw new AuthenticationError();
    }
    const identity = readSessionTokenIdentity(payload);
    if (!identity || (await sessionRepository.isActive(identity)) !== true) {
      throw new AuthenticationError();
    }
    return identity;
  };
}
