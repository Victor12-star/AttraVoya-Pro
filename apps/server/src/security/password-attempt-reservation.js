import { createHmac } from 'node:crypto';

const WINDOW_MS = 15 * 60_000;
const MAX_ATTEMPTS = 10;
const MAX_IDENTITIES = 10_000;

/**
 * Inactive shared password-attempt reservation. All attempts count, including
 * successful passwords. The dedicated key must be shared across replicas.
 * Callers must also enforce source-level limits and bounded record retention.
 */
export function createPasswordAttemptReservation({
  prismaClient,
  identityKey,
  maxIdentities = MAX_IDENTITIES,
  purpose = 'login',
}) {
  if (
    !['login', 'reset-request'].includes(purpose) ||
    typeof prismaClient?.$transaction !== 'function' ||
    !Buffer.isBuffer(identityKey) ||
    identityKey.length !== 32 ||
    !Number.isSafeInteger(maxIdentities) ||
    maxIdentities < 1 ||
    maxIdentities > MAX_IDENTITIES
  ) {
    throw new TypeError('Password attempt reservation dependencies are required.');
  }
  const key = Buffer.from(identityKey);
  const limit = purpose === 'reset-request' ? 3 : MAX_ATTEMPTS;
  const domain =
    purpose === 'reset-request' ? 'attravoya:reset-request:v1:' : 'attravoya:password-attempt:v1:';

  return async function reserveAttempt(email) {
    if (typeof email !== 'string' || email.length === 0 || email.length > 254) {
      return false;
    }
    const normalized = email.trim().toLowerCase();
    if (!normalized) return false;
    const digest = createHmac('sha256', key)
      .update(domain)
      .update(normalized)
      .digest('hex');
    return prismaClient.$transaction(
      async (tx) => {
        // Serialize reservations before reading the wall clock.
        const lockKey = `password-attempt:${digest}`;
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))::text`;
        const where = { identityHash: digest };
        const current = await tx.passwordAttemptBudget.findUnique({ where });
        if (!current) {
          // Use the separate two-int advisory lock namespace for global admissions.
          // Existing identities never acquire this lock.
          await tx.$queryRaw`SELECT pg_advisory_xact_lock(1742301, 1)::text`;
          const count = await tx.passwordAttemptBudget.count();
          if (!Number.isSafeInteger(count) || count < 0) {
            throw new Error('Invalid password attempt identity count.');
          }
          if (count >= maxIdentities) return false;
        }
        const rows = await tx.$queryRaw`SELECT clock_timestamp() AS "now"`;
        const now = Array.isArray(rows) && rows.length === 1 ? rows[0]?.now : null;
        if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
          throw new Error('Invalid PostgreSQL clock result.');
        }
        if (current) {
          if (
            !(current.windowStart instanceof Date) ||
            !Number.isFinite(current.windowStart.getTime()) ||
            !Number.isSafeInteger(current.attempts) ||
            current.attempts < 1
          ) {
            throw new Error('Invalid password attempt budget.');
          }
          if (now.getTime() - current.windowStart.getTime() < WINDOW_MS) {
            if (current.attempts >= limit) return false;
            await tx.passwordAttemptBudget.update({
              where,
              data: { attempts: { increment: 1 } },
            });
            return true;
          }
        }
        const data = { windowStart: now, attempts: 1 };
        await tx.passwordAttemptBudget.upsert({
          where,
          create: { identityHash: digest, ...data },
          update: data,
        });
        return true;
      },
      { isolationLevel: 'ReadCommitted' },
    );
  };
}

/**
 * Inactive maintenance operation. Delete at most one bounded batch per call.
 * Never wait on an in-use identity, and recheck expiration after locking it.
 * The caller must schedule and rate-limit maintenance separately.
 */
export function createPasswordAttemptCleanup({ prismaClient, batchSize = 50 }) {
  if (
    typeof prismaClient?.$transaction !== 'function' ||
    !Number.isSafeInteger(batchSize) ||
    batchSize < 1 ||
    batchSize > 100
  ) {
    throw new TypeError('Invalid password attempt cleanup dependencies.');
  }

  return async function cleanupExpiredAttempts() {
    return prismaClient.$transaction(async (tx) => {
      const rows = await tx.$queryRaw`SELECT clock_timestamp() AS "now"`;
      const now = Array.isArray(rows) && rows.length === 1 ? rows[0]?.now : null;
      if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
        throw new Error('Invalid PostgreSQL clock result.');
      }
      const cutoff = new Date(now.getTime() - WINDOW_MS);
      const candidates = await tx.passwordAttemptBudget.findMany({
        where: { windowStart: { lte: cutoff } },
        orderBy: [{ windowStart: 'asc' }, { identityHash: 'asc' }],
        select: { identityHash: true },
        take: batchSize,
      });

      let deleted = 0;
      for (const { identityHash } of candidates) {
        const lockKey = `password-attempt:${identityHash}`;
        const locks = await tx.$queryRaw`
          SELECT pg_try_advisory_xact_lock(hashtextextended(${lockKey}, 0)) AS "locked"
        `;
        const locked = Array.isArray(locks) && locks.length === 1 ? locks[0]?.locked : null;
        if (typeof locked !== 'boolean') {
          throw new Error('Invalid PostgreSQL cleanup lock result.');
        }
        if (!locked) continue;

        // A reservation may have refreshed the row after candidate selection.
        const result = await tx.passwordAttemptBudget.deleteMany({
          where: { identityHash, windowStart: { lte: cutoff } },
        });
        deleted += result.count;
      }
      return { scanned: candidates.length, deleted };
    });
  };
}
