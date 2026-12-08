import { createHash, randomBytes } from 'node:crypto';

import { AUTH_TOKEN_BYTES, TOKEN_HASH_ALGORITHM } from '../modules/auth/auth.contracts.js';

const DENY = Object.freeze({ decision: 'DENY' });
const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const REFRESH_PATTERN = /^[A-Za-z0-9_-]{64}$/;

/**
 * Inactive privileged refresh composition. Lookup must be server-owned and
 * rotation must use the shared account lock and atomic assurance predicate.
 * Ordinary traveler refresh requires a separate coordinated path.
 */
export function createMfaCommittedRefreshService({
  enabled = false,
  findSession,
  rotate,
  requirePrivilegedAssurance,
  issueAccessToken,
}) {
  if (
    typeof enabled !== 'boolean' ||
    typeof findSession !== 'function' ||
    typeof rotate !== 'function' ||
    typeof requirePrivilegedAssurance !== 'function' ||
    typeof issueAccessToken !== 'function'
  ) {
    throw new TypeError('Trusted refresh dependencies are required.');
  }

  return Object.freeze({
    async refresh(refreshToken) {
      if (!enabled || typeof refreshToken !== 'string' || !REFRESH_PATTERN.test(refreshToken)) {
        return DENY;
      }
      const currentHash = createHash(TOKEN_HASH_ALGORITHM).update(refreshToken).digest('hex');
      const session = await findSession(currentHash);
      const now = new Date();
      if (
        typeof session?.id !== 'string' ||
        !ID_PATTERN.test(session.id) ||
        typeof session.userId !== 'string' ||
        !ID_PATTERN.test(session.userId) ||
        session.refreshTokenHash !== currentHash ||
        session.revokedAt !== null ||
        !(session.expiresAt instanceof Date) ||
        !(session.expiresAt.getTime() > now.getTime())
      ) {
        return DENY;
      }

      const nextToken = randomBytes(AUTH_TOKEN_BYTES).toString('base64url');
      const nextHash = createHash(TOKEN_HASH_ALGORITHM).update(nextToken).digest('hex');
      const identity = { userId: session.userId, sessionId: session.id };
      const rotated = await rotate({ ...identity, currentHash, nextHash, now });
      if (rotated !== true) return DENY;

      // Rotation must have committed before any credential can be returned.
      await requirePrivilegedAssurance(identity);
      const accessToken = await issueAccessToken({ userId: session.userId, session });
      if (typeof accessToken !== 'string' || !accessToken.trim()) {
        throw new Error('Access token signing failed.');
      }
      await requirePrivilegedAssurance(identity);

      return {
        decision: 'ISSUED',
        accessToken,
        refreshToken: nextToken,
        refreshExpiresAt: session.expiresAt,
      };
    },
  });
}
