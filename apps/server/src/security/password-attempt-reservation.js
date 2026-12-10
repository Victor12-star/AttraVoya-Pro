import { createHmac } from 'node:crypto';

const WINDOW_MS = 15 * 60_000;
const MAX_ATTEMPTS = 10;

/**
 * Inactive shared password-attempt reservation. All attempts count, including
 * successful passwords. The dedicated key must be shared across replicas.
 * Callers must also enforce source-level limits and bounded record retention.
 */
export function createPasswordAttemptReservation({ prismaClient, identityKey }) {
  if (
    typeof prismaClient?.$transaction !== 'function' ||
    !Buffer.isBuffer(identityKey) ||
    identityKey.length !== 32
  ) {
    throw new TypeError('Password attempt reservation dependencies are required.');
  }
  const key = Buffer.from(identityKey);

  return async function reserveAttempt(email) {
    if (typeof email !== 'string' || email.length === 0 || email.length > 254) {
      return false;
    }
    const normalized = email.trim().toLowerCase();
    if (!normalized) return false;
    const digest = createHmac('sha256', key)
      .update('attravoya:password-attempt:v1:')
      .update(normalized)
      .digest('hex');
    return prismaClient.$transaction(async (tx) => {
      // Serialize reservations before reading the wall clock.
      const lockKey = 'password-attempt:' + digest;
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))::text`;
      const rows = await tx.$queryRaw`SELECT clock_timestamp() AS "now"`;
      const now = Array.isArray(rows) && rows.length === 1 ? rows[0]?.now : null;
      if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
        throw new Error('Invalid PostgreSQL clock result.');
      }
      const where = { identityHash: digest };
      const current = await tx.passwordAttemptBudget.findUnique({ where });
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
          if (current.attempts >= MAX_ATTEMPTS) return false;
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
    });
  };
}
