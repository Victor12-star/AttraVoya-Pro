import { createMfaAccessSessionRepository } from './mfa-access-session-repository.js';
import { createMfaAccountLockCoordinator } from './mfa-account-lock-coordinator.js';
import { createMfaAssuranceReadRepository } from './mfa-assurance-read-repository.js';
import { createMfaCombinedRefreshService } from './mfa-combined-refresh-service.js';
import { createMfaFactorVerificationRepository } from './mfa-factor-verification-repository.js';
import { createMfaPrivilegedRequestBoundary } from './mfa-privileged-request-boundary.js';
import { createMfaPrivilegedSessionPolicy } from './mfa-privileged-session-policy.js';
import { createMfaRefreshAssurancePolicy } from './mfa-refresh-assurance-policy.js';
import { createMfaSessionTokenIssuer } from './mfa-session-token-issuer.js';

/**
 * Route-free composition using a single supplied Prisma client.
 * The signer must enforce configured issuer, audience and expiry.
 * No live route registration or activation is performed here.
 */
export function createMfaDatabaseRefreshService({
  prismaClient,
  signAccessToken,
  enabled = false,
}) {
  if (
    typeof prismaClient?.user?.findUnique !== 'function' ||
    typeof prismaClient?.authSession?.findUnique !== 'function'
  ) {
    throw new TypeError('Refresh database dependencies are required.');
  }

  const repository = {
    async findAuthorizationContextByUserId(userId) {
      const user = await prismaClient.user.findUnique({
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
  const sessionPolicy = createMfaPrivilegedSessionPolicy({
    repository,
    factorRepository: createMfaFactorVerificationRepository({ prismaClient }),
  });
  const assurancePolicy = createMfaRefreshAssurancePolicy({
    sessionPolicy,
    assuranceRepository: createMfaAssuranceReadRepository({ prismaClient }),
  });
  const lock = createMfaAccountLockCoordinator({ prismaClient });
  const issueAccessToken = createMfaSessionTokenIssuer({
    sessionRepository: createMfaAccessSessionRepository({ prismaClient }),
    signAccessToken,
  });

  return createMfaCombinedRefreshService({
    enabled,
    async findSession(refreshTokenHash) {
      return prismaClient.authSession.findUnique({
        where: { refreshTokenHash },
        select: {
          id: true,
          userId: true,
          refreshTokenHash: true,
          revokedAt: true,
          expiresAt: true,
        },
      });
    },
    sessionPolicy,
    rotateOrdinary: lock.rotateOrdinary,
    rotatePrivileged: lock.rotate,
    requirePrivilegedAssurance: createMfaPrivilegedRequestBoundary({ assurancePolicy }),
    issueAccessToken,
    async cleanupFailedRotation({ userId, sessionId, nextHash }) {
      await lock.withAccountLock(userId, async (tx) => {
        const revokedAt = new Date();
        const updated = await tx.authSession.updateMany({
          where: { id: sessionId, userId, refreshTokenHash: nextHash, revokedAt: null },
          data: { revokedAt },
        });
        if (updated.count === 0) return;
        if (updated.count !== 1) throw new Error('Invalid failed rotation cleanup result.');
        await tx.mfaSessionAssurance.updateMany({
          where: { sessionId, userId, revokedAt: null },
          data: { revokedAt },
        });
      });
    },
  });
}
