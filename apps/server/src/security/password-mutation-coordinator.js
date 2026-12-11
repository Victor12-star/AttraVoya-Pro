import { createMfaAccountLockCoordinator } from './mfa-account-lock-coordinator.js';
import { createMfaAccountSessionRevocation } from './mfa-account-session-revocation.js';

function validHash(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 512;
}

async function databaseNow(tx) {
  const rows = await tx.$queryRaw`SELECT clock_timestamp() AS "now"`;
  const now = Array.isArray(rows) && rows.length === 1 ? rows[0]?.now : null;
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new Error('Invalid PostgreSQL clock result.');
  }
  return now;
}

async function invalidateCredentials(tx, userId, now) {
  const revocation = createMfaAccountSessionRevocation({
    prismaClient: { $transaction: (action) => action(tx) },
  });
  await revocation.revokeAll({ userId, now });
  await tx.mfaChallenge.updateMany({
    where: { userId, consumedAt: null },
    data: { consumedAt: now },
  });
  await tx.passwordResetToken.updateMany({
    where: { userId, usedAt: null },
    data: { usedAt: now },
  });
  // An unfinished enrollment must not survive a password mutation.
  // Never remove an enabled factor or its recovery codes here.
  await tx.mfaTotpCredential.deleteMany({ where: { userId, enabledAt: null } });
}

/**
 * Inactive password mutation repository. Callers must authenticate the change
 * request and hash new passwords before entry. Reset tokens must be hashed
 * server-side. No live route imports this module.
 */
export function createCoordinatedPasswordMutation({ prismaClient }) {
  const lock = createMfaAccountLockCoordinator({ prismaClient });
  if (typeof prismaClient?.passwordResetToken?.findUnique !== 'function') {
    throw new TypeError('Password mutation repository dependencies are required.');
  }

  return Object.freeze({
    async change({ userId, expectedHash, passwordHash }) {
      if (!validHash(expectedHash) || !validHash(passwordHash) || expectedHash === passwordHash) {
        return false;
      }
      return lock.withAccountLock(userId, async (tx) => {
        const now = await databaseNow(tx);
        const updated = await tx.user.updateMany({
          where: { id: userId, passwordHash: expectedHash, status: 'ACTIVE', deletedAt: null },
          data: { passwordHash },
        });
        if (updated.count !== 1) return false;
        await invalidateCredentials(tx, userId, now);
        return true;
      });
    },

    async reset({ tokenHash, passwordHash }) {
      if (typeof tokenHash !== 'string' || !/^[a-f0-9]{64}$/.test(tokenHash)) return null;
      if (!validHash(passwordHash)) return null;

      // Discover the account without holding a row lock. Revalidate the token
      // under the same account lock used by login and password changes.
      const candidate = await prismaClient.passwordResetToken.findUnique({
        where: { tokenHash },
        select: { userId: true },
      });
      if (!candidate) return null;
      const { userId } = candidate;
      return lock.withAccountLock(userId, async (tx) => {
        const now = await databaseNow(tx);
        const user = await tx.user.findUnique({
          where: { id: userId },
          select: { id: true, email: true, status: true, deletedAt: true },
        });
        if (!user || user.status !== 'ACTIVE' || user.deletedAt !== null) return null;
        const claimed = await tx.passwordResetToken.updateMany({
          where: { tokenHash, userId, usedAt: null, expiresAt: { gt: now } },
          data: { usedAt: now },
        });
        if (claimed.count !== 1) return null;
        const updated = await tx.user.updateMany({
          where: { id: userId, status: 'ACTIVE', deletedAt: null },
          data: { passwordHash },
        });
        if (updated.count !== 1) throw new Error('Password reset account changed.');
        await invalidateCredentials(tx, userId, now);
        return { id: user.id, email: user.email };
      });
    },
  });
}
