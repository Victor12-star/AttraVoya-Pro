import { createHmac, randomBytes } from 'node:crypto';

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import {
  createPasswordAttemptCleanup,
  createPasswordAttemptReservation,
} from '../../../apps/server/src/security/password-attempt-reservation.js';

import {
  createPasswordSourceCleanup,
  createPasswordSourceReservation,
} from '../../../apps/server/src/security/password-source-reservation.js';

import { createPasswordBudgetMaintenance } from '../../../apps/server/src/security/password-budget-maintenance.js';

import { createConfiguredPasswordAdmission } from '../../../apps/server/src/security/password-admission.js';

const describeDatabase =
  process.env.DATABASE_POOL_EXHAUSTION_TEST === '1' ? describe : describe.skip;

async function withFixture(action) {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is required for password attempt concurrency tests.');
  }

  // Each adapter owns its own pool and represents an independent server client.
  const first = new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 1 }) });
  const second = new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 1 }) });
  const identityKey = randomBytes(32);
  const email = `password-budget-${randomBytes(16).toString('hex')}@example.test`;
  const identityHash = createHmac('sha256', identityKey)
    .update('attravoya:password-attempt:v1:')
    .update(email)
    .digest('hex');
  const where = { identityHash };
  const reserveFirst = createPasswordAttemptReservation({ prismaClient: first, identityKey });
  const reserveSecond = createPasswordAttemptReservation({ prismaClient: second, identityKey });

  try {
    await action({ first, second, identityKey, email, where, reserveFirst, reserveSecond });
  } finally {
    try {
      await first.passwordAttemptBudget.deleteMany({ where });
    } finally {
      await Promise.all([first.$disconnect(), second.$disconnect()]);
    }
  }
}

describeDatabase('password attempt PostgreSQL concurrency', () => {
  it('shares the ten-attempt budget across independent clients and normalized identities', async () => {
    await withFixture(async ({ first, email, where, reserveFirst, reserveSecond }) => {
      const results = [];
      // Bounded concurrent waves keep pool acquisition within the transaction timeout.
      for (let wave = 0; wave < 7; wave += 1) {
        const pair = await Promise.allSettled([
          reserveFirst(email),
          reserveSecond(`  ${email.toUpperCase()}  `),
        ]);
        for (const result of pair) {
          if (result.status === 'rejected') throw result.reason;
          results.push(result.value);
        }
      }
      expect(results.filter(Boolean)).toHaveLength(10);
      expect(results.filter((result) => !result)).toHaveLength(4);
      const stored = await first.passwordAttemptBudget.findUniqueOrThrow({ where });
      expect(stored.attempts).toBe(10);
    });
  });

  it('resets an expired window only once under concurrent reservations', async () => {
    await withFixture(async ({ first, email, where, reserveFirst, reserveSecond }) => {
      await first.passwordAttemptBudget.create({
        data: { ...where, attempts: 10, windowStart: new Date(0) },
      });

      const results = await Promise.allSettled([reserveFirst(email), reserveSecond(email)]);
      expect(results).toEqual([
        { status: 'fulfilled', value: true },
        { status: 'fulfilled', value: true },
      ]);
      const stored = await first.passwordAttemptBudget.findUniqueOrThrow({ where });
      expect(stored.attempts).toBe(2);
      expect(stored.windowStart.getTime()).toBeGreaterThan(0);
    });
  });

  it('rolls back a reservation if its real database transaction fails', async () => {
    await withFixture(async ({ first, second, identityKey, email, where, reserveSecond }) => {
      const reserveWithRollback = createPasswordAttemptReservation({
        identityKey,
        prismaClient: {
          $transaction: (action) =>
            first.$transaction(async (tx) => {
              await action(tx);
              throw new Error('simulated reservation rollback');
            }),
        },
      });

      await expect(reserveWithRollback(email)).rejects.toThrow('simulated reservation rollback');
      expect(await second.passwordAttemptBudget.findUnique({ where })).toBeNull();
      expect(await reserveSecond(email)).toBe(true);
      expect((await first.passwordAttemptBudget.findUniqueOrThrow({ where })).attempts).toBe(1);
    });
  });
});

describeDatabase('password attempt PostgreSQL cleanup', () => {
  it('deletes only a bounded batch of expired rows and preserves active budgets', async () => {
    await withFixture(async ({ first, where, email, reserveFirst }) => {
      await withFixture(async ({ where: expiredA }) => {
        await withFixture(async ({ where: expiredB }) => {
          await reserveFirst(email);
          await first.passwordAttemptBudget.createMany({
            data: [
              { ...expiredA, windowStart: new Date(0), attempts: 10 },
              { ...expiredB, windowStart: new Date(1), attempts: 10 },
            ],
          });
          const cleanup = createPasswordAttemptCleanup({ prismaClient: first, batchSize: 1 });
          expect(await cleanup()).toEqual({ scanned: 1, deleted: 1 });
          expect(await first.passwordAttemptBudget.findUnique({ where: expiredA })).toBeNull();
          expect(await first.passwordAttemptBudget.findUnique({ where: expiredB })).not.toBeNull();
          expect(await cleanup()).toEqual({ scanned: 1, deleted: 1 });
          expect(await first.passwordAttemptBudget.findUnique({ where: expiredB })).toBeNull();
          expect((await first.passwordAttemptBudget.findUniqueOrThrow({ where })).attempts).toBe(1);
        });
      });
    });
  });

  it('skips an identity locked by another client and preserves its refreshed window', async () => {
    await withFixture(async ({ first, second, where, email, reserveFirst }) => {
      await first.passwordAttemptBudget.create({
        data: { ...where, windowStart: new Date(0), attempts: 10 },
      });
      const cleanup = createPasswordAttemptCleanup({ prismaClient: second, batchSize: 1 });
      await first.$transaction(async (tx) => {
        const lockKey = `password-attempt:${where.identityHash}`;
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))::text`;
        expect(await cleanup()).toEqual({ scanned: 1, deleted: 0 });
        expect(await tx.passwordAttemptBudget.findUnique({ where })).not.toBeNull();
      });
      expect(await reserveFirst(email)).toBe(true);
      expect(await cleanup()).toEqual({ scanned: 0, deleted: 0 });
      expect((await first.passwordAttemptBudget.findUniqueOrThrow({ where })).attempts).toBe(1);
    });
  });
});

describeDatabase('password attempt PostgreSQL identity capacity', () => {
  it('admits only one new identity for the last slot across independent clients', async () => {
    await withFixture(async ({ first, identityKey, email, where }) => {
      await withFixture(async (other) => {
        const baseline = await first.passwordAttemptBudget.count();
        const maxIdentities = baseline + 1;
        const reserveA = createPasswordAttemptReservation({
          prismaClient: first,
          identityKey,
          maxIdentities,
        });
        const reserveB = createPasswordAttemptReservation({
          prismaClient: other.second,
          identityKey: other.identityKey,
          maxIdentities,
        });

        const results = await Promise.allSettled([reserveA(email), reserveB(other.email)]);
        expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(2);
        expect(results).toContainEqual({ status: 'fulfilled', value: true });
        expect(results).toContainEqual({ status: 'fulfilled', value: false });
        expect(await first.passwordAttemptBudget.count()).toBe(maxIdentities);

        const admittedA = Boolean(await first.passwordAttemptBudget.findUnique({ where }));
        const winner = admittedA ? reserveA : reserveB;
        const winnerEmail = admittedA ? email : other.email;
        const winnerWhere = admittedA ? where : other.where;
        const loser = admittedA ? reserveB : reserveA;
        const loserEmail = admittedA ? other.email : email;

        expect(await winner(winnerEmail)).toBe(true);
        expect(await loser(loserEmail)).toBe(false);
        await first.passwordAttemptBudget.update({
          where: winnerWhere,
          data: { windowStart: new Date(0) },
        });
        expect(await winner(winnerEmail)).toBe(true);
        expect(await loser(loserEmail)).toBe(false);
        expect(await first.passwordAttemptBudget.count()).toBe(maxIdentities);

        await first.passwordAttemptBudget.update({
          where: winnerWhere,
          data: { windowStart: new Date(0) },
        });
        const cleanup = createPasswordAttemptCleanup({ prismaClient: first, batchSize: 1 });
        expect(await cleanup()).toEqual({ scanned: 1, deleted: 1 });
        expect(await loser(loserEmail)).toBe(true);
        expect(await first.passwordAttemptBudget.count()).toBe(maxIdentities);
      });
    });
  });
});

describeDatabase('password source PostgreSQL concurrency', () => {
  it('shares a bounded source budget and recovers capacity after cleanup', async () => {
    await withFixture(async ({ first, second, identityKey }) => {
      const prefix = '2001:db8:0:1';
      const identityHash = createHmac('sha256', identityKey)
        .update('attravoya:password-source:v1:')
        .update(`${prefix}::/64`)
        .digest('hex');
      const otherHash = createHmac('sha256', identityKey)
        .update('attravoya:password-source:v1:')
        .update('192.0.2.1')
        .digest('hex');
      const where = { identityHash };
      const baseline = await first.passwordSourceBudget.count();
      const maxIdentities = baseline + 1;
      const reserveA = createPasswordSourceReservation({
        prismaClient: first,
        identityKey,
        maxIdentities,
      });
      const reserveB = createPasswordSourceReservation({
        prismaClient: second,
        identityKey,
        maxIdentities,
      });

      try {
        const results = [];
        for (let wave = 0; wave < 16; wave += 1) {
          const pair = await Promise.allSettled([
            reserveA(`${prefix}::1`),
            reserveB(`${prefix}::2`),
          ]);
          for (const result of pair) {
            if (result.status === 'rejected') throw result.reason;
            results.push(result.value);
          }
        }
        expect(results.filter(Boolean)).toHaveLength(30);
        expect(results.filter((result) => !result)).toHaveLength(2);
        expect((await first.passwordSourceBudget.findUniqueOrThrow({ where })).attempts).toBe(30);
        expect(await reserveB('192.0.2.1')).toBe(false);
        expect(await first.passwordSourceBudget.count()).toBe(maxIdentities);
        await first.passwordSourceBudget.update({
          where,
          data: { windowStart: new Date(0) },
        });
        const cleanup = createPasswordSourceCleanup({ prismaClient: second, batchSize: 1 });
        expect(await cleanup()).toEqual({ scanned: 1, deleted: 1 });
        expect(await reserveB('192.0.2.1')).toBe(true);
        expect(await first.passwordSourceBudget.count()).toBe(maxIdentities);
      } finally {
        await first.passwordSourceBudget.deleteMany({
          where: { identityHash: { in: [identityHash, otherHash] } },
        });
      }
    });
  });
});

describeDatabase('password budget PostgreSQL maintenance', () => {
  it('shares a durable cleanup cadence across clients and preserves active records', async () => {
    await withFixture(async ({ first, second, where }) => {
      const sourceWhere = { identityHash: randomBytes(32).toString('hex') };
      const activeWhere = { identityHash: randomBytes(32).toString('hex') };
      const checkpointWhere = { id: 1 };
      const previous = await first.passwordBudgetCleanupState.findUnique({
        where: checkpointWhere,
      });
      const cycleA = createPasswordBudgetMaintenance({ prismaClient: first, batchSize: 1 });
      const cycleB = createPasswordBudgetMaintenance({ prismaClient: second, batchSize: 1 });
      try {
        await first.passwordBudgetCleanupState.deleteMany({ where: checkpointWhere });
        await first.passwordAttemptBudget.create({
          data: { ...where, attempts: 10, windowStart: new Date(0) },
        });
        await first.passwordSourceBudget.createMany({
          data: [
            { ...sourceWhere, attempts: 30, windowStart: new Date(0) },
            { ...activeWhere, attempts: 1, windowStart: new Date() },
          ],
        });

        await first.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT pg_advisory_xact_lock(1742301, 3)::text`;
          expect(await cycleB()).toEqual({ status: 'busy' });
        });
        expect(await cycleA()).toEqual({
          status: 'completed',
          attempts: { scanned: 1, deleted: 1 },
          sources: { scanned: 1, deleted: 1 },
          enrollment: { scanned: 0, deleted: 0 },
        });
        expect(await cycleB()).toEqual({ status: 'not-due' });
        expect(await first.passwordAttemptBudget.findUnique({ where })).toBeNull();
        expect(await first.passwordSourceBudget.findUnique({ where: sourceWhere })).toBeNull();
        expect(await first.passwordSourceBudget.findUnique({ where: activeWhere })).not.toBeNull();

        await first.passwordBudgetCleanupState.update({
          where: checkpointWhere,
          data: { lastRunAt: new Date(0) },
        });
        const results = await Promise.allSettled([cycleA(), cycleB()]);
        expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(2);
        expect(results).toContainEqual({
          status: 'fulfilled',
          value: {
            status: 'completed',
            attempts: { scanned: 0, deleted: 0 },
            sources: { scanned: 0, deleted: 0 },
            enrollment: { scanned: 0, deleted: 0 },
          },
        });
        expect(
          results.some(
            (result) =>
              result.status === 'fulfilled' && ['busy', 'not-due'].includes(result.value.status),
          ),
        ).toBe(true);
      } finally {
        await first.passwordSourceBudget.deleteMany({
          where: { identityHash: { in: [sourceWhere.identityHash, activeWhere.identityHash] } },
        });
        await first.passwordBudgetCleanupState.deleteMany({ where: checkpointWhere });
        if (previous) await first.passwordBudgetCleanupState.create({ data: previous });
      }
    });
  });
});

describeDatabase('coordinated PostgreSQL password admission', () => {
  it('charges denied accounts to the source and blocks new accounts at the source limit', async () => {
    await withFixture(async ({ first, second, identityKey, email, where }) => {
      const sourceKey = randomBytes(32);
      const source = '192.0.2.42';
      const sourceHash = createHmac('sha256', sourceKey)
        .update('attravoya:password-source:v1:')
        .update(source)
        .digest('hex');
      const otherEmail = `other-${email}`;
      const otherHash = createHmac('sha256', identityKey)
        .update('attravoya:password-attempt:v1:')
        .update(otherEmail)
        .digest('hex');
      const environment = {
        MFA_ENCRYPTION_KEY: randomBytes(32).toString('base64url'),
        PASSWORD_ATTEMPT_IDENTITY_KEY: identityKey.toString('base64url'),
        PASSWORD_SOURCE_IDENTITY_KEY: sourceKey.toString('base64url'),
        JWT_ACCESS_SECRET: randomBytes(32).toString('hex'),
        COOKIE_SECRET: randomBytes(32).toString('hex'),
        DATA_ENCRYPTION_KEY: randomBytes(32).toString('hex'),
      };
      const proxy = { mode: 'direct' };
      const admitA = createConfiguredPasswordAdmission({ prismaClient: first, environment, proxy });
      const admitB = createConfiguredPasswordAdmission({
        prismaClient: second,
        environment,
        proxy,
      });
      const request = {
        raw: { socket: { remoteAddress: source }, rawHeaders: ['X-Forwarded-For', '203.0.113.1'] },
      };

      try {
        const results = [];
        for (let wave = 0; wave < 15; wave += 1) {
          const pair = await Promise.allSettled([
            admitA({ request, email }),
            admitB({ request, email }),
          ]);
          for (const result of pair) {
            if (result.status === 'rejected') throw result.reason;
            results.push(result.value);
          }
        }
        expect(results.filter(Boolean)).toHaveLength(10);
        expect(results.filter((result) => !result)).toHaveLength(20);
        expect((await first.passwordAttemptBudget.findUniqueOrThrow({ where })).attempts).toBe(10);
        const storedSource = await first.passwordSourceBudget.findUniqueOrThrow({
          where: { identityHash: sourceHash },
        });
        expect(storedSource.attempts).toBe(30);
        expect(await admitB({ request, email: otherEmail })).toBe(false);
        expect(
          await first.passwordAttemptBudget.findUnique({ where: { identityHash: otherHash } }),
        ).toBeNull();
      } finally {
        await first.passwordSourceBudget.deleteMany({ where: { identityHash: sourceHash } });
        await first.passwordAttemptBudget.deleteMany({ where: { identityHash: otherHash } });
      }
    });
  });
});

describeDatabase('password reset request PostgreSQL admission', () => {
  it('shares reset limits across clients without consuming login identity capacity', async () => {
    await withFixture(async ({ first, second, identityKey, email, where, reserveFirst }) => {
      const resetWhere = {
        identityHash: createHmac('sha256', identityKey)
          .update('attravoya:reset-request:v1:')
          .update(email)
          .digest('hex'),
      };
      const reserveA = createPasswordAttemptReservation({
        prismaClient: first,
        identityKey,
        purpose: 'reset-request',
      });
      const reserveB = createPasswordAttemptReservation({
        prismaClient: second,
        identityKey,
        purpose: 'reset-request',
      });
      try {
        const results = [];
        for (let wave = 0; wave < 3; wave += 1) {
          results.push(...(await Promise.all([reserveA(email), reserveB(email.toUpperCase())])));
        }
        expect(results.filter(Boolean)).toHaveLength(3);
        const resetBudget = await first.passwordAttemptBudget.findUniqueOrThrow({
          where: resetWhere,
        });
        expect(resetBudget.attempts).toBe(3);
        expect(await reserveFirst(email)).toBe(true);
        expect((await first.passwordAttemptBudget.findUniqueOrThrow({ where })).attempts).toBe(1);
      } finally {
        await first.passwordAttemptBudget.deleteMany({ where: resetWhere });
      }
    });
  });
});
