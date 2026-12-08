import { AuthenticationError } from '../errors/app-error.js';
import { readSessionTokenIdentity } from '../security/mfa-session-token-claims.js';

/**
 * Inactive Fastify hook for a session-bound privileged access credential.
 * Requires current session validity and independent persisted MFA assurance.
 * Do not register until the session-bound issuer and cutover gates are ready.
 */
export function createMfaPrivilegedAuthenticateHook({
  sessionRepository,
  requirePrivilegedAssurance,
}) {
  if (
    typeof sessionRepository?.isActive !== 'function' ||
    typeof requirePrivilegedAssurance !== 'function'
  ) {
    throw new TypeError('Privileged authentication dependencies are required.');
  }

  return async function authenticatePrivileged(request) {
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
    await requirePrivilegedAssurance(identity);
    // Recheck after the assurance read; this is not a transaction lock.
    if ((await sessionRepository.isActive(identity)) !== true) {
      throw new AuthenticationError();
    }
  };
}
