import { AuthenticationError } from '../errors/app-error.js';
import { createSessionTokenClaims } from './mfa-session-token-claims.js';

/**
 * Inactive signer adapter. Call only after a successful issuance or rotation
 * transaction commits. The signer must enforce configured issuer, audience
 * and expiry. Never substitute this adapter for the issuance policy.
 */
export function createMfaSessionTokenIssuer({ sessionRepository, signAccessToken }) {
  if (
    typeof sessionRepository?.isActive !== 'function' ||
    typeof signAccessToken !== 'function'
  ) {
    throw new TypeError('Session-bound token issuer dependencies are required.');
  }

  /** @param {{userId: string, session: any}} input */
  return async function issue({ userId, session }) {
    const claims = createSessionTokenClaims({ userId, session });
    const identity = { userId: claims.sub, sessionId: claims.sid };
    if ((await sessionRepository.isActive(identity)) !== true) {
      throw new AuthenticationError();
    }
    const token = await signAccessToken(claims);
    if (typeof token !== 'string' || !token.trim()) {
      throw new Error('Access token signing failed.');
    }
    if ((await sessionRepository.isActive(identity)) !== true) {
      throw new AuthenticationError();
    }
    return token;
  };
}
