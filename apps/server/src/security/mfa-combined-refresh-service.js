import { createHash, randomBytes } from 'node:crypto';

import { AUTH_TOKEN_BYTES, TOKEN_HASH_ALGORITHM } from '../modules/auth/auth.contracts.js';

const DENY = Object.freeze({ decision: 'DENY' });
const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const REFRESH_PATTERN = /^[A-Za-z0-9_-]{64}$/;

/**
 * Inactive combined refresh service. The server selects exactly one rotation
 * path. Never fall back to ordinary rotation after privileged denial.
 * Both rotation dependencies must enforce their own atomic predicates under
 * the shared account lock. The signer must enforce session-bound claims.
 */
export function createMfaCombinedRefreshService({
  enabled = false,
  findSession,
  sessionPolicy,
  rotateOrdinary,
  rotatePrivileged,
  requirePrivilegedAssurance,
  issueAccessToken,
  cleanupFailedRotation,
}) {
  if (
    typeof enabled !== 'boolean' ||
    typeof findSession !== 'function' ||
    typeof sessionPolicy?.evaluate !== 'function' ||
    typeof rotateOrdinary !== 'function' ||
    typeof rotatePrivileged !== 'function' ||
    typeof requirePrivilegedAssurance !== 'function' ||
    typeof issueAccessToken !== 'function' ||
    typeof cleanupFailedRotation !== 'function'
  ) {
    throw new TypeError('Trusted combined refresh dependencies are required.');
  }

  return Object.freeze({
    async refresh(refreshToken) {
      if (!enabled || typeof refreshToken !== 'string' || !REFRESH_PATTERN.test(refreshToken)) {
        return DENY;
      }
      const currentHash = createHash(TOKEN_HASH_ALGORITHM).update(refreshToken).digest('hex');
      const session = await findSession(currentHash);
      if (
        typeof session?.id !== 'string' ||
        !ID_PATTERN.test(session.id) ||
        typeof session.userId !== 'string' ||
        !ID_PATTERN.test(session.userId) ||
        session.refreshTokenHash !== currentHash ||
        session.revokedAt !== null ||
        !(session.expiresAt instanceof Date) ||
        !(session.expiresAt.getTime() > Date.now())
      ) {
        return DENY;
      }

      const identity = { userId: session.userId, sessionId: session.id };
      const policy = await sessionPolicy.evaluate(identity.userId);
      const decision = policy?.decision;
      if (decision !== 'PASSWORD_ONLY' && decision !== 'MFA_REQUIRED') return DENY;

      const nextToken = randomBytes(AUTH_TOKEN_BYTES).toString('base64url');
      const nextHash = createHash(TOKEN_HASH_ALGORITHM).update(nextToken).digest('hex');
      const input = { ...identity, currentHash, nextHash, now: new Date() };
      let rotated;
      try {
        rotated =
          decision === 'MFA_REQUIRED' ? await rotatePrivileged(input) : await rotateOrdinary(input);
      } catch (error) {
        // A rejected transaction promise does not prove that the write rolled back.
        // Match only the newly generated hash; never revoke the original credential.
        await cleanupFailedRotation({ ...identity, nextHash });
        throw error;
      }
      if (rotated !== true) return DENY;

      async function recheck() {
        const current = await sessionPolicy.evaluate(identity.userId);
        if (current?.decision !== decision) return false;
        if (decision === 'MFA_REQUIRED') await requirePrivilegedAssurance(identity);
        return true;
      }

      let issued = false;
      try {
        if (!(await recheck())) return DENY;
        const accessToken = await issueAccessToken({ userId: identity.userId, session });
        if (typeof accessToken !== 'string' || !accessToken.trim()) {
          throw new Error('Access token signing failed.');
        }
        if (!(await recheck())) return DENY;

        issued = true;
        return {
          decision: 'ISSUED',
          accessToken,
          refreshToken: nextToken,
          refreshExpiresAt: session.expiresAt,
        };
      } finally {
        if (!issued) await cleanupFailedRotation({ ...identity, nextHash });
      }
    },
  });
}
