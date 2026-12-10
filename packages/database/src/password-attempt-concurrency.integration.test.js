import { createHmac, randomBytes } from 'node:crypto';

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { createPasswordAttemptReservation } from '../../../apps/server/src/security/password-attempt-reservation.js';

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
