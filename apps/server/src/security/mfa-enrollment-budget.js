import { isMfaAccountLockedTransaction } from './mfa-account-lock-coordinator.js';

const WINDOW_MS = 15 * 60_000;
const LIMIT = 5;

/**
 * Reserve a submission under the same account lock used by enrollment.
 * The reservation must commit before password or code verification.
 */
export async function reserveMfaEnrollmentAttempt({ tx, userId, now, operation }) {
  if (
    !isMfaAccountLockedTransaction(tx, userId) ||
    !(now instanceof Date) ||
    !Number.isFinite(now.getTime()) ||
    !['prepare', 'confirm'].includes(operation)
  ) {
    throw new TypeError('Invalid enrollment attempt reservation.');
  }
  const where = { userId };
  const current = await tx.mfaEnrollmentBudget.findUnique({ where });
  if (current) {
    if (
      !(current.windowStart instanceof Date) ||
      !Number.isFinite(current.windowStart.getTime()) ||
      ![current.prepareAttempts, current.confirmAttempts].every(
        (count) => Number.isSafeInteger(count) && count >= 0 && count <= LIMIT,
      )
    ) {
      throw new Error('Invalid enrollment attempt budget.');
    }
    if (now.getTime() - current.windowStart.getTime() < WINDOW_MS) {
      const field = operation === 'prepare' ? 'prepareAttempts' : 'confirmAttempts';
      if (current[field] >= LIMIT) return false;
      await tx.mfaEnrollmentBudget.update({
        where,
        data: { [field]: { increment: 1 } },
      });
      return true;
    }
  }

  const data = {
    windowStart: now,
    prepareAttempts: operation === 'prepare' ? 1 : 0,
    confirmAttempts: operation === 'confirm' ? 1 : 0,
  };
  await tx.mfaEnrollmentBudget.upsert({
    where,
    create: { userId, ...data },
    update: data,
  });
  return true;
}

/**
 * Bounded cleanup for expired enrollment budgets. Skip accounts whose
 * authentication state is being modified, then recheck expiry before deletion.
 */
export function createMfaEnrollmentBudgetCleanup({ prismaClient, batchSize = 50 }) {
  if (
    typeof prismaClient?.$transaction !== 'function' ||
    !Number.isSafeInteger(batchSize) ||
    batchSize < 1 ||
    batchSize > 100
  ) {
    throw new TypeError('Invalid enrollment budget cleanup dependencies.');
  }
  return async function cleanup() {
    return prismaClient.$transaction(async (tx) => {
      const rows = await tx.$queryRaw`SELECT clock_timestamp() AS "now"`;
      const now = Array.isArray(rows) && rows.length === 1 ? rows[0]?.now : null;
      if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
        throw new Error('Invalid PostgreSQL clock result.');
      }
      const cutoff = new Date(now.getTime() - WINDOW_MS);
      const candidates = await tx.mfaEnrollmentBudget.findMany({
        where: { windowStart: { lte: cutoff } },
        orderBy: [{ windowStart: 'asc' }, { userId: 'asc' }],
        select: { userId: true },
        take: batchSize,
      });
      let deleted = 0;
      for (const { userId } of candidates) {
        const locks = await tx.$queryRaw`
          SELECT pg_try_advisory_xact_lock(hashtextextended(${userId}, 0)) AS "locked"
        `;
        const locked = Array.isArray(locks) && locks.length === 1 ? locks[0]?.locked : null;
        if (typeof locked !== 'boolean') throw new Error('Invalid enrollment cleanup lock.');
        if (!locked) continue;
        const result = await tx.mfaEnrollmentBudget.deleteMany({
          where: { userId, windowStart: { lte: cutoff } },
        });
        deleted += result.count;
      }
      return { scanned: candidates.length, deleted };
    });
  };
}
