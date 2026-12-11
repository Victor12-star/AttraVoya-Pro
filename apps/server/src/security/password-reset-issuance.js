import { createHash, randomBytes } from 'node:crypto';

import { AUTH_TOKEN_BYTES, TOKEN_HASH_ALGORITHM } from '../modules/auth/auth.contracts.js';
import { createMfaAccountLockCoordinator } from './mfa-account-lock-coordinator.js';

const RESET_LIFETIME_MS = 60 * 60_000;

function eligible(account, now) {
  return (
    account &&
    account.status === 'ACTIVE' &&
    account.deletedAt === null &&
    account.emailVerifiedAt instanceof Date &&
    Number.isFinite(account.emailVerifiedAt.getTime()) &&
    account.emailVerifiedAt <= now &&
    typeof account.passwordHash === 'string' &&
    account.passwordHash.length > 0
  );
}

/**
 * Inactive reset issuance. Caller must enforce public admission limits and
 * deliver the token only to the returned, verified account email.
 * Never serialize the internal result into a public HTTP response.
 */
export function createCoordinatedPasswordResetIssuance({ prismaClient }) {
  const lock = createMfaAccountLockCoordinator({ prismaClient });
  if (typeof prismaClient?.user?.findUnique !== 'function') {
    throw new TypeError('Reset issuance repository dependencies are required.');
  }

  return async function issueReset(email) {
    if (typeof email !== 'string' || email.length === 0 || email.length > 254) return null;
    const normalized = email.trim().toLowerCase();
    if (!normalized) return null;
    const select = {
      id: true,
      email: true,
      passwordHash: true,
      status: true,
      deletedAt: true,
      emailVerifiedAt: true,
    };
    const snapshot = await prismaClient.user.findUnique({
      where: { email: normalized },
      select,
    });
    if (!eligible(snapshot, new Date())) return null;

    return lock.withAccountLock(snapshot.id, async (tx) => {
      const rows = await tx.$queryRaw`SELECT clock_timestamp() AS "now"`;
      const now = Array.isArray(rows) && rows.length === 1 ? rows[0]?.now : null;
      if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
        throw new Error('Invalid PostgreSQL clock result.');
      }
      const account = await tx.user.findUnique({ where: { id: snapshot.id }, select });
      if (
        !eligible(account, now) ||
        account.email !== normalized ||
        account.passwordHash !== snapshot.passwordHash
      ) {
        return null;
      }

      const resetToken = randomBytes(AUTH_TOKEN_BYTES).toString('base64url');
      const tokenHash = createHash(TOKEN_HASH_ALGORITHM).update(resetToken).digest('hex');
      const expiresAt = new Date(now.getTime() + RESET_LIFETIME_MS);
      await tx.passwordResetToken.updateMany({
        where: { userId: account.id, usedAt: null },
        data: { usedAt: now },
      });
      await tx.passwordResetToken.create({
        data: { userId: account.id, tokenHash, expiresAt },
      });
      // The lock transaction must commit before the caller can send the token.
      return { email: account.email, resetToken, expiresAt };
    });
  };
}
