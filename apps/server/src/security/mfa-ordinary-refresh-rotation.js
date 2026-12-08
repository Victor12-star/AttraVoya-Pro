import { ROLES } from '@attravoya/constants';

const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const HASH_PATTERN = /^[a-f0-9]{64}$/;

/**
 * Inactive ordinary-account refresh rotation. The conditional write rejects
 * privileged accounts even if a previous authorization read allowed refresh.
 * Call only inside the shared account lock; live routes remain unchanged.
 */
export function createMfaOrdinaryRefreshRotation({ prismaClient }) {
  if (typeof prismaClient?.authSession?.updateMany !== 'function') {
    throw new TypeError('Ordinary refresh rotation persistence is required.');
  }

  return Object.freeze({
    /** @param {{userId: string, sessionId: string, currentHash: string, nextHash: string, now: Date}} input */
    async rotate({ userId, sessionId, currentHash, nextHash, now }) {
      if (
        typeof userId !== 'string' ||
        !ID_PATTERN.test(userId) ||
        typeof sessionId !== 'string' ||
        !ID_PATTERN.test(sessionId) ||
        typeof currentHash !== 'string' ||
        !HASH_PATTERN.test(currentHash) ||
        typeof nextHash !== 'string' ||
        !HASH_PATTERN.test(nextHash) ||
        currentHash === nextHash ||
        !(now instanceof Date) ||
        !Number.isFinite(now.getTime())
      ) {
        throw new TypeError('Invalid trusted ordinary refresh rotation evidence.');
      }

      const updated = await prismaClient.authSession.updateMany({
        where: {
          id: sessionId,
          userId,
          refreshTokenHash: currentHash,
          revokedAt: null,
          expiresAt: { gt: now },
          user: {
            is: {
              status: 'ACTIVE',
              deletedAt: null,
              emailVerifiedAt: { lte: now },
              roles: {
                none: { role: { is: { key: { in: [ROLES.ADMIN, ROLES.SUPER_ADMIN] } } } },
              },
            },
          },
        },
        data: {
          refreshTokenHash: nextHash,
          lastUsedAt: now,
        },
      });

      if (updated?.count === 0) return false;
      if (updated?.count !== 1) {
        throw new Error('Invalid ordinary refresh rotation result.');
      }
      return true;
    },
  });
}
