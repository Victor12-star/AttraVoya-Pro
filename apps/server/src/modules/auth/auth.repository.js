import { prisma } from '@attravoya/database';
import { ROLES } from '@attravoya/constants';

function mapAuthorizationContext(user) {
  if (!user || user.deletedAt) return null;

  const roles = user.roles.map(({ role }) => role.key);
  const permissions = [
    ...new Set(
      user.roles.flatMap(({ role }) => role.permissions.map(({ permission }) => permission.key)),
    ),
  ];

  return {
    id: user.id,
    email: user.email,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt,
    roles,
    permissions,
  };
}

const authorizationSelect = {
  id: true,
  email: true,
  status: true,
  emailVerifiedAt: true,
  deletedAt: true,
  roles: {
    select: {
      role: {
        select: {
          key: true,
          permissions: {
            select: {
              permission: { select: { key: true } },
            },
          },
        },
      },
    },
  },
};

const claimedTokenSelect = {
  userId: true,
  user: { select: { deletedAt: true } },
};

const publicSessionSelect = {
  id: true,
  userAgent: true,
  lastUsedAt: true,
  expiresAt: true,
  createdAt: true,
};

/**
 * Authentication persistence is kept behind this repository so services do not
 * depend on Prisma query shapes. It also gives security tests a clean place to
 * inject in-memory doubles without opening a real PostgreSQL connection.
 */
export const authRepository = Object.freeze({
  async findAuthorizationContextByUserId(userId, tx) {
    // When issuance holds an account lock, the authorization read must use
    // that same transaction rather than a separate Prisma connection.
    if (tx !== undefined && typeof tx?.user?.findUnique !== 'function') {
      throw new TypeError('MFA authorization requires a valid database transaction.');
    }
    const client = tx === undefined ? prisma : tx;
    const user = await client.user.findUnique({
      where: { id: userId },
      select: authorizationSelect,
    });

    return mapAuthorizationContext(user);
  },

  async findPasswordHashByUserId(userId) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true, status: true, deletedAt: true, emailVerifiedAt: true },
    });
  },

  async changePasswordAndRevokeSessions({ userId, expectedHash, passwordHash, now = new Date() }) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.user.updateMany({
        where: { id: userId, passwordHash: expectedHash, status: 'ACTIVE', deletedAt: null },
        data: { passwordHash },
      });
      if (updated.count !== 1) return false;
      await tx.authSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.passwordResetToken.updateMany({
        where: { userId, usedAt: null },
        data: { usedAt: now },
      });
      return true;
    });
  },

  async findUserByEmailForLogin(email) {
    return prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        status: true,
        emailVerifiedAt: true,
        deletedAt: true,
      },
    });
  },

  async createUser({ email, passwordHash, firstName, lastName }) {
    return prisma.$transaction(async (tx) => {
      const userRole = await tx.role.findUnique({ where: { key: ROLES.USER } });
      if (!userRole) {
        throw new Error('Required USER role has not been seeded.');
      }

      return tx.user.create({
        data: {
          email,
          passwordHash,
          profile: {
            create: {
              firstName: firstName ?? null,
              lastName: lastName ?? null,
            },
          },
          roles: {
            create: { roleId: userRole.id },
          },
        },
        select: { id: true, email: true, status: true, emailVerifiedAt: true },
      });
    });
  },

  async createEmailVerificationToken({ userId, tokenHash, expiresAt }) {
    // Keep only the newest verification link usable. This limits the exposure
    // window when a traveller requests another email after losing an older one.
    return prisma.$transaction(async (tx) => {
      await tx.emailVerificationToken.updateMany({
        where: { userId, usedAt: null },
        data: { usedAt: new Date() },
      });
      return tx.emailVerificationToken.create({
        data: { userId, tokenHash, expiresAt },
      });
    });
  },

  async verifyEmailByTokenHash(tokenHash, now = new Date()) {
    return prisma.$transaction(async (tx) => {
      const claimed = await tx.emailVerificationToken.updateMany({
        where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) return null;

      const token = await tx.emailVerificationToken.findUnique({
        where: { tokenHash },
        select: claimedTokenSelect,
      });
      if (!token || token.user.deletedAt) return null;

      return tx.user.update({
        where: { id: token.userId },
        data: { status: 'ACTIVE', emailVerifiedAt: now },
        select: { id: true, email: true, status: true, emailVerifiedAt: true },
      });
    });
  },

  async createSession({ userId, refreshTokenHash, userAgent, ipHash, expiresAt }) {
    return prisma.authSession.create({
      data: {
        userId,
        refreshTokenHash,
        userAgent: userAgent ?? null,
        ipHash: ipHash ?? null,
        expiresAt,
      },
      select: { id: true, userId: true, expiresAt: true },
    });
  },

  async listActiveSessionsForUser(userId, now = new Date(), limit = 50) {
    return prisma.authSession.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: now } },
      orderBy: [{ lastUsedAt: 'desc' }, { id: 'desc' }],
      take: limit,
      select: publicSessionSelect,
    });
  },

  async revokeOwnedSession({ userId, sessionId, revokedAt = new Date() }) {
    const result = await prisma.authSession.updateMany({
      where: { id: sessionId, userId, revokedAt: null, expiresAt: { gt: revokedAt } },
      data: { revokedAt },
    });
    return result.count === 1;
  },

  async revokeAllActiveSessionsForUser(userId, revokedAt = new Date()) {
    return prisma.authSession.updateMany({
      where: { userId, revokedAt: null, expiresAt: { gt: revokedAt } },
      data: { revokedAt },
    });
  },

  async findActiveSessionByRefreshHash(refreshTokenHash, now = new Date()) {
    return prisma.authSession
      .findUnique({
        where: { refreshTokenHash },
        include: {
          user: {
            select: authorizationSelect,
          },
        },
      })
      .then((session) => {
        if (!session || session.revokedAt || session.expiresAt <= now) return null;
        const auth = mapAuthorizationContext(session.user);
        if (!auth) return null;
        return { ...session, auth };
      });
  },

  async rotateSession(input) {
    // Compare-and-swap the refresh credential. The old hash is part of the
    // write predicate so two requests that read the same session cannot both
    // rotate it successfully; only the first database update can match.
    const updated = await prisma.authSession.updateMany({
      where: {
        id: input.sessionId,
        refreshTokenHash: input.currentRefreshTokenHash,
        revokedAt: null,
      },
      data: {
        refreshTokenHash: input.nextRefreshTokenHash,
        lastUsedAt: input.lastUsedAt,
      },
    });

    return updated.count === 1;
  },

  async revokeSessionByRefreshHash(refreshTokenHash, revokedAt = new Date()) {
    return prisma.authSession.updateMany({
      where: { refreshTokenHash, revokedAt: null },
      data: { revokedAt },
    });
  },

  async updateLastLogin(userId, at = new Date()) {
    return prisma.user.update({ where: { id: userId }, data: { lastLoginAt: at } });
  },

  async createPasswordResetToken({ userId, tokenHash, expiresAt }) {
    // Invalidate prior unused reset tokens so only the newest email can reset
    // the password. This narrows the window if an older email is exposed.
    return prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: { userId, usedAt: null },
        data: { usedAt: new Date() },
      });
      return tx.passwordResetToken.create({ data: { userId, tokenHash, expiresAt } });
    });
  },

  async findUserIdByEmail(email) {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, deletedAt: true },
    });
    return user && !user.deletedAt ? user.id : null;
  },

  async resetPasswordByTokenHash({ tokenHash, passwordHash, now = new Date() }) {
    return prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({
        where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) return null;

      const token = await tx.passwordResetToken.findUnique({
        where: { tokenHash },
        select: claimedTokenSelect,
      });
      if (!token || token.user.deletedAt) return null;

      await tx.authSession.updateMany({
        where: { userId: token.userId, revokedAt: null },
        data: { revokedAt: now },
      });

      return tx.user.update({
        where: { id: token.userId },
        data: { passwordHash },
        select: { id: true, email: true },
      });
    });
  },
});
