import { createHash, randomBytes } from 'node:crypto';

import { AUTH_TOKEN_BYTES, TOKEN_HASH_ALGORITHM } from '../modules/auth/auth.contracts.js';
import { isMfaAccountLockedTransaction } from './mfa-account-lock-coordinator.js';
import { createMfaSessionIssuanceBoundary } from './mfa-session-issuance-boundary.js';
import { createMfaSessionPersistence } from './mfa-session-persistence.js';

const DENY = Object.freeze({ decision: 'DENY' });

/**
 * Inactive login composition. Only return credentials after the account-lock
 * transaction commits. The trusted password authenticator must return the
 * exact password hash it verified, never a hash supplied by the caller.
 * Live registration is not supported.
 */
export function createMfaCommittedLoginService({
  enabled = false,
  authenticatePassword,
  sessionPolicy,
  withAccountLock,
  completeMfaChallenge,
  issueAccessToken,
  refreshSessionDays = 30,
}) {
  if (
    typeof issueAccessToken !== 'function' ||
    !Number.isSafeInteger(refreshSessionDays) ||
    refreshSessionDays < 1 ||
    refreshSessionDays > 365 ||
    typeof enabled !== 'boolean'
  ) {
    throw new TypeError('Valid login signing configuration is required.');
  }

  const persistence = createMfaSessionPersistence();

  return Object.freeze({
    /** @param {{credentials?: any, challengeToken?: string, code?: string}} [input] */
    async login(input = {}) {
      if (!enabled) return DENY;

      const refreshToken = randomBytes(AUTH_TOKEN_BYTES).toString('base64url');
      const refreshTokenHash = createHash(TOKEN_HASH_ALGORITHM).update(refreshToken).digest('hex');
      let verifiedPasswordHash;
      /** @type {{userId: string, sessionId: string} | undefined} */
      let candidate;

      async function cleanup(userId, sessionId) {
        await withAccountLock(userId, async (tx) => {
          if (!isMfaAccountLockedTransaction(tx, userId)) {
            throw new TypeError('Login cleanup requires the account lock.');
          }
          const revokedAt = new Date();
          const updated = await tx.authSession.updateMany({
            where: {
              id: sessionId,
              userId,
              refreshTokenHash,
              revokedAt: null,
            },
            data: { revokedAt },
          });
          if (updated.count === 0) return;
          if (updated.count !== 1) throw new Error('Invalid failed login cleanup result.');
          await tx.mfaSessionAssurance.updateMany({
            where: { userId, sessionId, revokedAt: null },
            data: { revokedAt },
          });
        });
      }

      const boundary = createMfaSessionIssuanceBoundary({
        enabled,
        async authenticatePassword(credentials) {
          const authenticated = await authenticatePassword(credentials);
          if (typeof authenticated?.passwordHash !== 'string' || !authenticated.passwordHash) {
            return null;
          }
          verifiedPasswordHash = authenticated.passwordHash;
          return { userId: authenticated.userId };
        },
        sessionPolicy: {
          async evaluate(userId, tx) {
            if (!isMfaAccountLockedTransaction(tx, userId)) {
              throw new TypeError('Password revalidation requires the account lock.');
            }
            const current = await tx.user.findUnique({
              where: { id: userId },
              select: { passwordHash: true },
            });
            if (!current || current.passwordHash !== verifiedPasswordHash) return DENY;
            return sessionPolicy.evaluate(userId, tx);
          },
        },
        withAccountLock,
        completeMfaChallenge,
        async issueSession({ userId, assurance, tx }) {
          const now = new Date();
          const expiresAt = new Date(now.getTime() + refreshSessionDays * 86_400_000);
          const session = await persistence.persist({
            userId,
            assurance,
            refreshTokenHash,
            expiresAt,
            now,
            tx,
          });
          candidate = { userId, sessionId: session.id };
          return { decision: 'SESSION_COMMITTED', userId, session };
        },
      });

      // The boundary returns only after the trusted transaction resolves.
      let result;
      try {
        result = await boundary.issue(input);
      } catch (error) {
        // A transaction rejection can occur after the database commits.
        // Reconcile only the session created by this login attempt.
        if (candidate) await cleanup(candidate.userId, candidate.sessionId);
        throw error;
      }
      if (result?.decision !== 'SESSION_COMMITTED') return DENY;

      try {
        const accessToken = await issueAccessToken({
          userId: result.userId,
          session: result.session,
        });
        if (typeof accessToken !== 'string' || !accessToken.trim()) {
          throw new Error('Access token signing failed.');
        }
        return {
          decision: 'ISSUED',
          accessToken,
          refreshToken,
          refreshExpiresAt: result.session.expiresAt,
        };
      } catch (error) {
        await cleanup(result.userId, result.session.id);
        throw error;
      }
    },
  });
}
