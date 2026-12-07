import { randomBytes } from 'node:crypto';

import { afterAll, describe, expect, it } from 'vitest';

import { createMfaAccountLockCoordinator } from '../../../apps/server/src/security/mfa-account-lock-coordinator.js';
import { createMfaLoginChallengeRepository } from '../../../apps/server/src/security/mfa-login-challenge-repository.js';
import { createMfaSessionPersistence } from '../../../apps/server/src/security/mfa-session-persistence.js';
import { closeDatabase, prisma } from './index.js';

const enabled = process.env.DATABASE_POOL_EXHAUSTION_TEST === '1';
const describeDatabase = enabled ? describe : describe.skip;
const hash = () => randomBytes(32).toString('hex');

afterAll(async () => {
  if (enabled) await closeDatabase();
});

async function withFixture(action) {
  const user = await prisma.user.create({
    data: {
      email: `mfa-atomic-${hash()}@example.test`,
      passwordHash: 'fixture-password-hash',
      status: 'ACTIVE',
    },
    select: { id: true },
  });
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 60_000);
  const challengeHash = hash();
  const repository = createMfaLoginChallengeRepository({ prismaClient: prisma });
  const lock = createMfaAccountLockCoordinator({ prismaClient: prisma });
  const persistence = createMfaSessionPersistence();
  const challenge = { userId: user.id, challengeHash, purpose: 'ADMIN_LOGIN', expiresAt };
  try {
    await repository.createChallenge(challenge);
    const consume = (tx) =>
      repository.consumeChallenge({ ...challenge, now, maxAttempts: 5 }, tx);
    const persist = (tx, refreshTokenHash = hash()) =>
      persistence.persist({
        userId: user.id,
        assurance: 'MFA_VERIFIED',
        refreshTokenHash,
        expiresAt,
        now,
        tx,
      });
    const read = async () => ({
      challenge: await repository.findChallenge(challengeHash),
      sessions: await prisma.authSession.count({ where: { userId: user.id } }),
      assurances: await prisma.mfaSessionAssurance.count({ where: { userId: user.id } }),
    });
    await action({ lock, user, consume, persist, read });
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
  }
}

describeDatabase('MFA challenge and session PostgreSQL atomicity', () => {
  it('rolls back challenge consumption, session and assurance on transaction failure', async () => {
    await withFixture(async ({ lock, user, consume, persist, read }) => {
      await expect(
        lock.withAccountLock(user.id, async (tx) => {
          expect(await consume(tx)).toBe(true);
          await persist(tx);
          throw new Error('forced transaction rollback');
        }),
      ).rejects.toThrow('forced transaction rollback');

      expect(await read()).toMatchObject({
        challenge: { consumedAt: null },
        sessions: 0,
        assurances: 0,
      });
    });
  });

  it('allows only one session and assurance for concurrent claims of one challenge', async () => {
    await withFixture(async ({ lock, user, consume, persist, read }) => {
      const attempt = () =>
        lock.withAccountLock(user.id, async (tx) => {
          if (!(await consume(tx))) return null;
          return persist(tx);
        });
      const results = await Promise.all([attempt(), attempt()]);
      expect(results.filter(Boolean)).toHaveLength(1);
      expect(await read()).toMatchObject({
        challenge: { consumedAt: expect.any(Date) },
        sessions: 1,
        assurances: 1,
      });
    });
  });

  it('rolls back a second challenge claim when session creation violates uniqueness', async () => {
    await withFixture(async ({ lock, user, consume, persist, read }) => {
      const refreshTokenHash = hash();
      await lock.withAccountLock(user.id, (tx) => persist(tx, refreshTokenHash));

      await expect(
        lock.withAccountLock(user.id, async (tx) => {
          expect(await consume(tx)).toBe(true);
          return persist(tx, refreshTokenHash);
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      expect(await read()).toMatchObject({
        challenge: { consumedAt: null },
        sessions: 1,
        assurances: 1,
      });
    });
  });
});
