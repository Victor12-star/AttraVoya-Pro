import argon2 from 'argon2';

import { createMfaAccountLockCoordinator } from './mfa-account-lock-coordinator.js';
import { createMfaAccountSessionRevocation } from './mfa-account-session-revocation.js';
import { reserveMfaEnrollmentAttempt } from './mfa-enrollment-budget.js';
import { createMfaEnrollmentCore } from './mfa-enrollment-core.js';
import { createMfaEnrollmentRepository } from './mfa-enrollment-repository.js';

const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const DENIED = 'MFA enrollment is unavailable.';

async function readContext(client, userId, sessionId, now) {
  const account = await client.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      passwordHash: true,
      status: true,
      deletedAt: true,
      emailVerifiedAt: true,
      roles: { select: { role: { select: { key: true } } } },
    },
  });
  if (
    !account ||
    account.status !== 'ACTIVE' ||
    account.deletedAt !== null ||
    !(account.emailVerifiedAt instanceof Date) ||
    !Number.isFinite(account.emailVerifiedAt.getTime()) ||
    account.emailVerifiedAt > now ||
    !account.roles.some(({ role }) => ['ADMIN', 'SUPER_ADMIN'].includes(role.key))
  ) {
    throw new Error(DENIED);
  }
  const session = await client.authSession.findFirst({
    where: { id: sessionId, userId, revokedAt: null, expiresAt: { gt: now } },
    select: { id: true },
  });
  if (!session) throw new Error(DENIED);
  return account;
}

async function databaseNow(tx) {
  const rows = await tx.$queryRaw`SELECT clock_timestamp() AS "now"`;
  const now = Array.isArray(rows) && rows.length === 1 ? rows[0]?.now : null;
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new Error('Invalid PostgreSQL clock result.');
  }
  return now;
}

function assertSession(userId, sessionId) {
  if (
    typeof userId !== 'string' ||
    !ID_PATTERN.test(userId) ||
    typeof sessionId !== 'string' ||
    !ID_PATTERN.test(sessionId)
  ) {
    throw new Error(DENIED);
  }
}

/**
 * Inactive enrollment composition. The caller must supply verified session
 * identities, never user IDs or session IDs extracted from the request body.
 * Route-level trusted network admission and session identity are required.
 * @param {{prismaClient: any, encryptionKey: Buffer,
 *   verifyHash?: (hash: string, password: string) => Promise<boolean>}} options
 */
export function createCoordinatedMfaEnrollment({
  prismaClient,
  encryptionKey,
  verifyHash = argon2.verify,
}) {
  if (!Buffer.isBuffer(encryptionKey) || encryptionKey.length !== 32) {
    throw new TypeError('Dedicated MFA encryption key is required.');
  }
  if (typeof verifyHash !== 'function') throw new TypeError('Password verifier is required.');
  const key = Buffer.from(encryptionKey);
  const lock = createMfaAccountLockCoordinator({ prismaClient });

  function scopedEnrollment(tx) {
    return createMfaEnrollmentCore({
      repository: createMfaEnrollmentRepository({
        prismaClient: {
          mfaTotpCredential: tx.mfaTotpCredential,
          $transaction: (action) => action(tx),
        },
      }),
      encryptionKey: key,
      // Prepare has already verified the exact password snapshot and session.
      verifyPassword: async () => true,
    });
  }

  async function reserve(userId, sessionId, operation) {
    return lock.withAccountLock(userId, async (tx) => {
      const now = await databaseNow(tx);
      const account = await readContext(tx, userId, sessionId, now);
      const admitted = await reserveMfaEnrollmentAttempt({ tx, userId, now, operation });
      if (!admitted) throw new Error(DENIED);
      return account;
    });
  }

  return Object.freeze({
    async prepare({ userId, sessionId, password }) {
      assertSession(userId, sessionId);
      if (typeof password !== 'string' || password.length === 0 || password.length > 1024) {
        throw new Error(DENIED);
      }
      const snapshot = await reserve(userId, sessionId, 'prepare');
      if ((await verifyHash(snapshot.passwordHash, password)) !== true) throw new Error(DENIED);

      // Expensive password verification runs outside the account lock.
      return lock.withAccountLock(userId, async (tx) => {
        const now = await databaseNow(tx);
        const account = await readContext(tx, userId, sessionId, now);
        if (account.passwordHash !== snapshot.passwordHash) throw new Error(DENIED);
        const existing = await tx.mfaTotpCredential.findUnique({
          where: { userId },
          select: { enabledAt: true, pendingExpiresAt: true, pendingSessionId: true },
        });
        if (
          existing?.enabledAt ||
          (existing?.pendingExpiresAt > now && existing.pendingSessionId !== sessionId)
        ) {
          throw new Error(DENIED);
        }
        const result = await scopedEnrollment(tx).prepare({
          userId,
          account: account.email,
          password,
          now: now.getTime(),
        });
        await tx.mfaTotpCredential.update({
          where: { userId },
          data: { pendingSessionId: sessionId },
        });
        return result;
      });
    },

    async confirm({ userId, sessionId, code }) {
      assertSession(userId, sessionId);
      await reserve(userId, sessionId, 'confirm');
      return lock.withAccountLock(userId, async (tx) => {
        const now = await databaseNow(tx);
        await readContext(tx, userId, sessionId, now);
        const pending = await tx.mfaTotpCredential.findUnique({
          where: { userId },
          select: { pendingSessionId: true },
        });
        if (pending?.pendingSessionId !== sessionId) throw new Error(DENIED);
        const result = await scopedEnrollment(tx).confirm({ userId, code, now: now.getTime() });
        await tx.mfaTotpCredential.update({ where: { userId }, data: { pendingSessionId: null } });
        const revocation = createMfaAccountSessionRevocation({
          prismaClient: { $transaction: (action) => action(tx) },
        });
        await revocation.revokeAll({ userId, now });
        await tx.mfaChallenge.updateMany({
          where: { userId, consumedAt: null },
          data: { consumedAt: now },
        });
        // Recovery codes are returned only after this outer transaction commits.
        return result;
      });
    },
  });
}
