import { createMfaAccountSessionRevocation } from './mfa-account-session-revocation.js';
import { createMfaAssuredRefreshRotation } from './mfa-assured-refresh-rotation.js';
import { createMfaOrdinaryRefreshRotation } from './mfa-ordinary-refresh-rotation.js';

const lockedTransactions = new WeakMap();

/** Check transaction provenance and account binding during the lock callback. */
export function isMfaAccountLockedTransaction(tx, userId) {
  return lockedTransactions.get(tx) === userId && typeof userId === 'string';
}

const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * Inactive account-scoped synchronization protocol for MFA issuance, refresh and logout.
 *
 * The PostgreSQL transaction advisory lock is identical for both operations.
 * Every future session creation, privileged role mutation, and token issuer
 * must participate in a coordinated protocol before this can be used live.
 * A successful rotation does not itself authorize access-token issuance.
 *
 * No live routes or auth services import this coordinator.
 */
export function createMfaAccountLockCoordinator({ prismaClient }) {
  if (typeof prismaClient?.$transaction !== 'function') {
    throw new TypeError('MFA account lock coordinator requires Prisma transactions.');
  }

  async function withAccountLock(userId, action) {
    if (typeof action !== 'function') {
      throw new TypeError('MFA account lock requires a transaction callback.');
    }
    if (typeof userId !== 'string' || !ID_PATTERN.test(userId)) {
      throw new TypeError('Valid MFA account lock identity is required.');
    }
    return prismaClient.$transaction(async (tx) => {
      if (typeof tx?.$queryRaw !== 'function') {
        throw new TypeError('PostgreSQL transaction advisory lock is required.');
      }

      // Parameterized tagged template: no untrusted SQL string interpolation.
      // Same userId must be used for all cooperating account operations.
      // Cast PostgreSQL's void result to a Prisma-supported type without changing the lock.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 0))::text`;
      lockedTransactions.set(tx, userId);
      try {
        return await action(tx);
      } finally {
        lockedTransactions.delete(tx);
      }
    });
  }

  async function readDatabaseClock(tx) {
    const rows = await tx.$queryRaw`SELECT clock_timestamp() AS "now"`;
    const now = Array.isArray(rows) && rows.length === 1 ? rows[0]?.now : null;
    if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
      throw new Error('Invalid PostgreSQL clock result.');
    }
    return now;
  }

  return Object.freeze({
    // Reuse the identical lock for the inactive MFA issuance boundary.
    // The callback must use this transaction for every authorization read,
    // challenge consumption and session write. Do not enable live issuance
    // before all role mutations and token paths share this lock protocol.
    withAccountLock,

    async revokeAll(input) {
      return withAccountLock(input?.userId, (tx) => {
        const repository = createMfaAccountSessionRevocation({
          // Execute the existing all-or-nothing revocation in this lock-held tx.
          prismaClient: { $transaction: (action) => action(tx) },
        });
        return repository.revokeAll(input);
      });
    },

    async rotateOrdinary(input) {
      return withAccountLock(input?.userId, async (tx) => {
        const rotation = createMfaOrdinaryRefreshRotation({ prismaClient: tx });
        // Read the database wall clock after the lock, not transaction start time.
        const now = await readDatabaseClock(tx);
        return rotation.rotate({ ...input, now });
      });
    },

    async rotate(input) {
      return withAccountLock(input?.userId, async (tx) => {
        const rotation = createMfaAssuredRefreshRotation({ prismaClient: tx });
        // Read the database wall clock after the lock, not transaction start time.
        const now = await readDatabaseClock(tx);
        return rotation.rotate({ ...input, now });
      });
    },
  });
}
