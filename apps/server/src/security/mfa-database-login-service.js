import { createMfaAccessSessionRepository } from './mfa-access-session-repository.js';
import { createMfaAccountLockCoordinator } from './mfa-account-lock-coordinator.js';
import { createMfaCommittedLoginService } from './mfa-committed-login-service.js';
import { createMfaFactorVerificationCore } from './mfa-factor-verification-core.js';
import { createMfaFactorVerificationRepository } from './mfa-factor-verification-repository.js';
import { createMfaLoginChallengeCore } from './mfa-login-challenge-core.js';
import { createMfaLoginChallengeRepository } from './mfa-login-challenge-repository.js';
import { createMfaPasswordAuthenticator } from './mfa-password-authenticator.js';
import { createMfaPrivilegedSessionPolicy } from './mfa-privileged-session-policy.js';
import { createMfaSessionTokenIssuer } from './mfa-session-token-issuer.js';

/** @typedef {(input: {request: unknown, email: unknown}) => Promise<boolean>} PasswordAdmission */

/**
 * Route-free login composition using one supplied database client.
 * The signer must enforce configured issuer, audience and expiry.
 * No live route registration or activation is performed.
 */
export function createMfaDatabaseLoginService({
  prismaClient,
  encryptionKey,
  signAccessToken,
  admitPassword = /** @type {PasswordAdmission | undefined} */ (undefined),
  enabled = false,
  refreshSessionDays = 30,
}) {
  if (typeof prismaClient?.user?.findUnique !== 'function') {
    throw new TypeError('Login database dependencies are required.');
  }

  if (enabled && typeof admitPassword !== 'function') {
    throw new TypeError('Enabled login requires coordinated password admission.');
  }

  const repository = {
    async findUserByEmailForLogin(email) {
      return prismaClient.user.findUnique({
        where: { email },
        select: {
          id: true,
          passwordHash: true,
          status: true,
          deletedAt: true,
          emailVerifiedAt: true,
        },
      });
    },
    async findAuthorizationContextByUserId(userId, tx) {
      const client = tx === undefined ? prismaClient : tx;
      const user = await client.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          status: true,
          deletedAt: true,
          emailVerifiedAt: true,
          roles: { select: { role: { select: { key: true } } } },
        },
      });
      if (!user || user.deletedAt || !Array.isArray(user.roles)) return null;
      return { ...user, roles: user.roles.map(({ role }) => role.key) };
    },
  };
  const factorRepository = createMfaFactorVerificationRepository({ prismaClient });
  const factor = createMfaFactorVerificationCore({
    repository: factorRepository,
    encryptionKey,
  });
  const challenges = createMfaLoginChallengeCore({
    repository: createMfaLoginChallengeRepository({ prismaClient }),
    verifyFactor: factor.verify,
  });
  const lock = createMfaAccountLockCoordinator({ prismaClient });
  const authenticatePassword = createMfaPasswordAuthenticator({ repository });
  const sessionPolicy = createMfaPrivilegedSessionPolicy({ repository, factorRepository });
  const committed = createMfaCommittedLoginService({
    enabled,
    refreshSessionDays,
    authenticatePassword,
    sessionPolicy,
    withAccountLock: lock.withAccountLock,
    async completeMfaChallenge({ userId, challengeToken, code, tx }) {
      // The committed login boundary holds the same account lock as issuance.
      // Count failed codes across all recent challenges, even consumed ones.
      const rows = await tx.$queryRaw`SELECT clock_timestamp() AS "now"`;
      const now = Array.isArray(rows) && rows.length === 1 ? rows[0]?.now : null;
      if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
        throw new Error('Invalid PostgreSQL clock result.');
      }
      const totals = await tx.mfaChallenge.aggregate({
        where: {
          userId,
          purpose: 'ADMIN_LOGIN',
          createdAt: { gte: new Date(now.getTime() - 15 * 60_000) },
        },
        _sum: { attempts: true },
      });
      const attempts = totals?._sum?.attempts;
      if (attempts !== null && (!Number.isSafeInteger(attempts) || attempts < 0)) {
        throw new Error('Invalid MFA attempt total.');
      }
      if (attempts >= 5) return false;
      return challenges.complete({ userId, challengeToken, code, tx, now: now.getTime() });
    },
    issueAccessToken: createMfaSessionTokenIssuer({
      sessionRepository: createMfaAccessSessionRepository({ prismaClient }),
      signAccessToken,
    }),
  });

  return Object.freeze({
    /**
     * @param {{credentials?: any, challengeToken?: string, code?: string}} [input]
     * @param {unknown} [request]
     */
    async login(input = {}, request = undefined) {
      if (!enabled || typeof admitPassword !== 'function') {
        return Object.freeze({ decision: 'DENY' });
      }
      if ((await admitPassword({ request, email: input.credentials?.email })) !== true) {
        return Object.freeze({ decision: 'DENY' });
      }
      return committed.login(input);
    },
    /** @param {unknown} [request] */
    async begin(credentials, request = undefined) {
      if (!enabled || typeof admitPassword !== 'function') {
        return Object.freeze({ decision: 'DENY' });
      }
      if ((await admitPassword({ request, email: credentials?.email })) !== true) {
        return Object.freeze({ decision: 'DENY' });
      }
      const authenticated = await authenticatePassword(credentials);
      if (!authenticated) return Object.freeze({ decision: 'DENY' });
      const { userId, passwordHash } = authenticated;
      return lock.withAccountLock(userId, async (tx) => {
        const current = await tx.user.findUnique({
          where: { id: userId },
          select: { passwordHash: true },
        });
        if (!current || current.passwordHash !== passwordHash) {
          return Object.freeze({ decision: 'DENY' });
        }
        const { decision } = await sessionPolicy.evaluate(userId, tx);
        if (decision === 'PASSWORD_ONLY') {
          return Object.freeze({ decision: 'PASSWORD_VERIFIED' });
        }
        if (decision === 'ENROLLMENT_REQUIRED') {
          return Object.freeze({ decision: 'ENROLLMENT_REQUIRED' });
        }
        if (decision !== 'MFA_REQUIRED') return Object.freeze({ decision: 'DENY' });
        // Count all recently issued challenges, including consumed ones.
        // The shared account lock serializes the count and insertion across replicas.
        const rows = await tx.$queryRaw`SELECT clock_timestamp() AS "now"`;
        const now = Array.isArray(rows) && rows.length === 1 ? rows[0]?.now : null;
        if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
          throw new Error('Invalid PostgreSQL clock result.');
        }
        const count = await tx.mfaChallenge.count({
          where: {
            userId,
            purpose: 'ADMIN_LOGIN',
            createdAt: { gte: new Date(now.getTime() - 15 * 60_000) },
          },
        });
        if (!Number.isSafeInteger(count) || count < 0) {
          throw new Error('Invalid MFA challenge count.');
        }
        if (count >= 3) return Object.freeze({ decision: 'DENY' });
        const challenge = await challenges.issue({ userId, tx, now: now.getTime() });
        return Object.freeze({ decision: 'MFA_CHALLENGE', ...challenge });
      });
    },
  });
}
