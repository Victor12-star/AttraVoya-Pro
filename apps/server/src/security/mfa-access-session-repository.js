const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * Read current session validity from PostgreSQL for a verified access identity.
 * No live route uses this adapter. A positive result is not MFA assurance.
 */
export function createMfaAccessSessionRepository({ prismaClient }) {
  if (typeof prismaClient?.authSession?.findFirst !== 'function') {
    throw new TypeError('Access session repository is required.');
  }

  return Object.freeze({
    /** @param {{userId?: string, sessionId?: string, now?: number}} [input] */
    async isActive({ userId, sessionId, now = Date.now() } = {}) {
      if (
        typeof userId !== 'string' ||
        !ID_PATTERN.test(userId) ||
        typeof sessionId !== 'string' ||
        !ID_PATTERN.test(sessionId) ||
        !Number.isSafeInteger(now) ||
        now < 0 ||
        !Number.isFinite(new Date(now).getTime())
      ) {
        return false;
      }
      const time = new Date(now);
      const session = await prismaClient.authSession.findFirst({
        where: {
          id: sessionId,
          userId,
          revokedAt: null,
          expiresAt: { gt: time },
          user: {
            is: {
              status: 'ACTIVE',
              deletedAt: null,
              emailVerifiedAt: { not: null, lte: time },
            },
          },
        },
        select: { id: true, userId: true, revokedAt: true, expiresAt: true },
      });

      return (
        session?.id === sessionId &&
        session.userId === userId &&
        session.revokedAt === null &&
        session.expiresAt instanceof Date &&
        session.expiresAt.getTime() > now
      );
    },
  });
}
