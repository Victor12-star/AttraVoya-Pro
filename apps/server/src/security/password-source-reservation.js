import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';

const WINDOW_MS = 15 * 60_000;
const MAX_ATTEMPTS = 30;
const MAX_IDENTITIES = 10_000;

// Only accept a bare IP from a trusted request boundary, never a header or port.
export function normalizePasswordSource(source) {
  if (typeof source !== 'string' || source.length > 45 || source.includes('%')) return null;
  const version = isIP(source);
  if (version === 4) return source;
  if (version !== 6) return null;

  const canonical = new URL(`http://[${source}]/`).hostname.slice(1, -1);
  const halves = canonical.split('::');
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves[1] ? halves[1].split(':') : [];
  const groups =
    halves.length === 2
      ? [...left, ...Array(8 - left.length - right.length).fill('0'), ...right]
      : left;
  const values = groups.map((group) => Number.parseInt(group, 16));
  if (values.slice(0, 5).every((value) => value === 0) && values[5] === 0xffff) {
    return [values[6] >> 8, values[6] & 255, values[7] >> 8, values[7] & 255].join('.');
  }
  const prefix = values
    .slice(0, 4)
    .map((value) => value.toString(16))
    .join(':');
  return `${prefix}::/64`;
}

/**
 * Inactive shared source reservation. The dedicated key must be shared across replicas.
 * Call only with a trusted network source before reserving an account identity.
 * This provisional limit counts all submissions and groups IPv6 sources by /64.
 */
export function createPasswordSourceReservation({
  prismaClient,
  identityKey,
  maxIdentities = MAX_IDENTITIES,
}) {
  if (
    typeof prismaClient?.$transaction !== 'function' ||
    !Buffer.isBuffer(identityKey) ||
    identityKey.length !== 32 ||
    !Number.isSafeInteger(maxIdentities) ||
    maxIdentities < 1 ||
    maxIdentities > MAX_IDENTITIES
  ) {
    throw new TypeError('Password source reservation dependencies are required.');
  }
  const key = Buffer.from(identityKey);

  return async function reserveSource(source) {
    const normalized = normalizePasswordSource(source);
    if (!normalized) return false;
    const digest = createHmac('sha256', key)
      .update('attravoya:password-source:v1:')
      .update(normalized)
      .digest('hex');
    return prismaClient.$transaction(
      async (tx) => {
        // Serialize reservations before reading the wall clock.
        const lockKey = `password-source:${digest}`;
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))::text`;
        const where = { identityHash: digest };
        const current = await tx.passwordSourceBudget.findUnique({ where });
        if (!current) {
          // Use the separate two-int advisory lock namespace for global admissions.
          // Existing identities never acquire this lock.
          await tx.$queryRaw`SELECT pg_advisory_xact_lock(1742301, 2)::text`;
          const count = await tx.passwordSourceBudget.count();
          if (!Number.isSafeInteger(count) || count < 0) {
            throw new Error('Invalid password source identity count.');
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
            throw new Error('Invalid password source budget.');
          }
          if (now.getTime() - current.windowStart.getTime() < WINDOW_MS) {
            if (current.attempts >= MAX_ATTEMPTS) return false;
            await tx.passwordSourceBudget.update({
              where,
              data: { attempts: { increment: 1 } },
            });
            return true;
          }
        }
        const data = { windowStart: now, attempts: 1 };
        await tx.passwordSourceBudget.upsert({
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
export function createPasswordSourceCleanup({ prismaClient, batchSize = 50 }) {
  if (
    typeof prismaClient?.$transaction !== 'function' ||
    !Number.isSafeInteger(batchSize) ||
    batchSize < 1 ||
    batchSize > 100
  ) {
    throw new TypeError('Invalid password source cleanup dependencies.');
  }

  return async function cleanupExpiredSources() {
    return prismaClient.$transaction(async (tx) => {
      const rows = await tx.$queryRaw`SELECT clock_timestamp() AS "now"`;
      const now = Array.isArray(rows) && rows.length === 1 ? rows[0]?.now : null;
      if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
        throw new Error('Invalid PostgreSQL clock result.');
      }
      const cutoff = new Date(now.getTime() - WINDOW_MS);
      const candidates = await tx.passwordSourceBudget.findMany({
        where: { windowStart: { lte: cutoff } },
        orderBy: [{ windowStart: 'asc' }, { identityHash: 'asc' }],
        select: { identityHash: true },
        take: batchSize,
      });

      let deleted = 0;
      for (const { identityHash } of candidates) {
        const lockKey = `password-source:${identityHash}`;
        const locks = await tx.$queryRaw`
          SELECT pg_try_advisory_xact_lock(hashtextextended(${lockKey}, 0)) AS "locked"
        `;
        const locked = Array.isArray(locks) && locks.length === 1 ? locks[0]?.locked : null;
        if (typeof locked !== 'boolean') {
          throw new Error('Invalid PostgreSQL cleanup lock result.');
        }
        if (!locked) continue;

        // A reservation may have refreshed the row after candidate selection.
        const result = await tx.passwordSourceBudget.deleteMany({
          where: { identityHash, windowStart: { lte: cutoff } },
        });
        deleted += result.count;
      }
      return { scanned: candidates.length, deleted };
    });
  };
}
