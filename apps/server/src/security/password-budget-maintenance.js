import { createMfaEnrollmentBudgetCleanup } from './mfa-enrollment-budget.js';
import { createPasswordAttemptCleanup } from './password-attempt-reservation.js';
import { createPasswordSourceCleanup } from './password-source-reservation.js';

const INTERVAL_MS = 30_000;

function validateInterval(intervalMs) {
  if (!Number.isSafeInteger(intervalMs) || intervalMs < 10_000 || intervalMs > 300_000) {
    throw new TypeError('Invalid password budget maintenance interval.');
  }
}

/**
 * Inactive shared maintenance cycle. One transaction owns the scheduler lock,
 * all bounded cleanup batches and the durable cadence checkpoint.
 */
export function createPasswordBudgetMaintenance({
  prismaClient,
  batchSize = 50,
  intervalMs = INTERVAL_MS,
}) {
  validateInterval(intervalMs);
  if (
    typeof prismaClient?.$transaction !== 'function' ||
    !Number.isSafeInteger(batchSize) ||
    batchSize < 1 ||
    batchSize > 100
  ) {
    throw new TypeError('Invalid password budget maintenance dependencies.');
  }

  return async function runCycle() {
    return prismaClient.$transaction(
      async (tx) => {
        const locks = await tx.$queryRaw`
          SELECT pg_try_advisory_xact_lock(1742301, 3) AS "locked"
        `;
        const locked = Array.isArray(locks) && locks.length === 1 ? locks[0]?.locked : null;
        if (typeof locked !== 'boolean') throw new Error('Invalid maintenance lock result.');
        if (!locked) return { status: 'busy' };

        const rows = await tx.$queryRaw`SELECT clock_timestamp() AS "now"`;
        const now = Array.isArray(rows) && rows.length === 1 ? rows[0]?.now : null;
        if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
          throw new Error('Invalid PostgreSQL clock result.');
        }
        const where = { id: 1 };
        const checkpoint = await tx.passwordBudgetCleanupState.findUnique({ where });
        if (checkpoint) {
          if (
            !(checkpoint.lastRunAt instanceof Date) ||
            !Number.isFinite(checkpoint.lastRunAt.getTime())
          ) {
            throw new Error('Invalid password budget maintenance checkpoint.');
          }
          if (now.getTime() - checkpoint.lastRunAt.getTime() < intervalMs) {
            return { status: 'not-due' };
          }
        }

        // Reuse the existing cleanup functions on this transaction, without
        // opening nested transactions or acquiring additional pool connections.
        const scopedClient = { $transaction: async (action) => action(tx) };
        const attempts = await createPasswordAttemptCleanup({
          prismaClient: scopedClient,
          batchSize,
        })();
        const sources = await createPasswordSourceCleanup({
          prismaClient: scopedClient,
          batchSize,
        })();
        const enrollment = await createMfaEnrollmentBudgetCleanup({
          prismaClient: scopedClient,
          batchSize,
        })();
        await tx.passwordBudgetCleanupState.upsert({
          where,
          create: { id: 1, lastRunAt: now },
          update: { lastRunAt: now },
        });
        return { status: 'completed', attempts, sources, enrollment };
      },
      { isolationLevel: 'ReadCommitted', timeout: 10_000 },
    );
  };
}

/**
 * Inactive local lifecycle driver. Start explicitly and stop before closing
 * the database pool. A failed cycle reports only a generic failure signal.
 * @param {{runCycle: () => Promise<unknown>, onFailure: () => void, intervalMs?: number}} options
 */
export function createPasswordBudgetScheduler({ runCycle, onFailure, intervalMs = INTERVAL_MS }) {
  validateInterval(intervalMs);
  if (typeof runCycle !== 'function' || typeof onFailure !== 'function') {
    throw new TypeError('Invalid password budget scheduler dependencies.');
  }

  let started = false;
  let stopped = false;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  /** @type {Promise<void> | undefined} */
  let inFlight;

  function schedule() {
    if (stopped) return;
    timer = setTimeout(() => {
      timer = undefined;
      inFlight = (async () => {
        try {
          await runCycle();
        } catch {
          try {
            onFailure();
          } catch {
            // Reporting must not leave the maintenance lifecycle rejected.
          }
        } finally {
          schedule();
        }
      })();
    }, intervalMs);
    timer.unref();
  }

  return {
    start() {
      if (started || stopped) return;
      started = true;
      schedule();
    },
    async stop() {
      stopped = true;
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      await inFlight;
    },
  };
}
