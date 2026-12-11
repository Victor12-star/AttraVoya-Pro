import { createHash, createHmac, randomBytes } from 'node:crypto';

import { afterAll, describe, expect, it, vi } from 'vitest';

import { createAuthService } from '../../../apps/server/src/modules/auth/auth.service.js';
import { createAdminRoleRepository } from '../../../apps/server/src/modules/users/admin-role.repository.js';
import { createMfaAccessSessionRepository } from '../../../apps/server/src/security/mfa-access-session-repository.js';
import { createMfaAccountLockCoordinator } from '../../../apps/server/src/security/mfa-account-lock-coordinator.js';
import { createMfaCommittedLoginService } from '../../../apps/server/src/security/mfa-committed-login-service.js';
import { createCoordinatedMfaEnrollment } from '../../../apps/server/src/security/mfa-coordinated-enrollment.js';
import { createMfaDatabaseLoginService } from '../../../apps/server/src/security/mfa-database-login-service.js';
import { createMfaDatabaseRefreshService } from '../../../apps/server/src/security/mfa-database-refresh-service.js';
import { createMfaFactorVerificationCore } from '../../../apps/server/src/security/mfa-factor-verification-core.js';
import { createMfaFactorVerificationRepository } from '../../../apps/server/src/security/mfa-factor-verification-repository.js';
import { createMfaEnrollmentBudgetCleanup } from '../../../apps/server/src/security/mfa-enrollment-budget.js';
import { createMfaLoginChallengeCore } from '../../../apps/server/src/security/mfa-login-challenge-core.js';
import { createMfaLoginChallengeRepository } from '../../../apps/server/src/security/mfa-login-challenge-repository.js';
import { createMfaPrivilegedSessionPolicy } from '../../../apps/server/src/security/mfa-privileged-session-policy.js';
import { encryptTotpSecret } from '../../../apps/server/src/security/mfa-secret-crypto.js';
import { createMfaSessionIssuanceBoundary } from '../../../apps/server/src/security/mfa-session-issuance-boundary.js';
import { createMfaSessionPersistence } from '../../../apps/server/src/security/mfa-session-persistence.js';
import { createCoordinatedPasswordMutation } from '../../../apps/server/src/security/password-mutation-coordinator.js';
import { createCoordinatedPasswordResetIssuance } from '../../../apps/server/src/security/password-reset-issuance.js';
import { closeDatabase, prisma } from './index.js';

const enabled = process.env.DATABASE_POOL_EXHAUSTION_TEST === '1';
const describeDatabase = enabled ? describe : describe.skip;
const hash = () => randomBytes(32).toString('hex');

function deferredSignal() {
  let resolve = () => {};
  const promise = new Promise((complete) => {
    resolve = () => complete(undefined);
  });
  return { promise, resolve };
}

// Commit the first real transaction, then simulate losing its acknowledgement.
function loseFirstCommitConfirmation() {
  let first = true;
  return {
    user: prisma.user,
    authSession: prisma.authSession,
    mfaTotpCredential: prisma.mfaTotpCredential,
    mfaSessionAssurance: prisma.mfaSessionAssurance,
    async $transaction(action) {
      const result = await prisma.$transaction(action);
      if (first) {
        first = false;
        throw new Error('simulated lost commit confirmation');
      }
      return result;
    },
  };
}

// Public RFC test-vector secret, used exclusively in the disposable database.
function codeAt(now) {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)));
  const digest = createHmac('sha1', '12345678901234567890').update(message).digest();
  const offset = digest[digest.length - 1] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

afterAll(async () => {
  if (enabled) await closeDatabase();
});

async function withFixture(action) {
  const user = await prisma.user.create({
    data: {
      email: `mfa-atomic-${hash()}@example.test`,
      passwordHash: 'fixture-password-hash',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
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
    const key = randomBytes(32);
    const expectedEnvelope = encryptTotpSecret({
      secret: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',
      userId: user.id,
      key,
    });
    await prisma.mfaTotpCredential.create({
      data: { userId: user.id, secretEnvelope: expectedEnvelope, enabledAt: now },
    });
    const factor = createMfaFactorVerificationRepository({ prismaClient: prisma });
    const verification = createMfaFactorVerificationCore({
      repository: factor,
      encryptionKey: key,
    });
    const challenges = createMfaLoginChallengeCore({
      repository,
      verifyFactor: verification.verify,
    });
    const issueChallenge = () => challenges.issue({ userId: user.id, now: now.getTime() });
    const completeChallenge = (tx, challengeToken) => {
      return challenges.complete({
        userId: user.id,
        challengeToken,
        code: codeAt(now.getTime()),
        now: now.getTime(),
        tx,
      });
    };
    const consumeCounter = (tx) => {
      return factor.consumeTotpCounter({ userId: user.id, expectedEnvelope, counter: 100 }, tx);
    };
    const readCounter = async () => {
      const current = await factor.findEnabledFactor(user.id);
      return current?.lastAcceptedCounter;
    };
    const consume = (tx) => repository.consumeChallenge({ ...challenge, now, maxAttempts: 5 }, tx);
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
    const role = await prisma.role.upsert({
      where: { key: 'ADMIN' },
      update: {},
      create: { key: 'ADMIN', name: 'Administrator' },
    });
    const assignPrivilege = () => {
      return prisma.userRole.create({ data: { userId: user.id, roleId: role.id } });
    };
    const boundary = createMfaSessionIssuanceBoundary({
      enabled: true,
      // Stub only the password authentication boundary in this database test.
      authenticatePassword: async () => ({ userId: user.id }),
      sessionPolicy: createMfaPrivilegedSessionPolicy({ factorRepository: factor }),
      withAccountLock: lock.withAccountLock,
      completeMfaChallenge: (input) => challenges.complete({ ...input, now: now.getTime() }),
      issueSession: (input) => {
        return persistence.persist({
          ...input,
          refreshTokenHash: hash(),
          expiresAt,
          now,
        });
      },
    });
    await action({
      lock,
      user,
      consume,
      persist,
      read,
      consumeCounter,
      readCounter,
      issueChallenge,
      completeChallenge,
      assignPrivilege,
      boundary,
      code: codeAt(now.getTime()),
      key,
      now,
    });
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
  }
}

async function withRoleMutation(user, action) {
  const owner = await prisma.user.create({
    data: {
      email: `mfa-owner-fixture-${hash()}@example.test`,
      passwordHash: 'fixture-owner-password-hash',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });
  try {
    const role = await prisma.role.upsert({
      where: { key: 'SUPER_ADMIN' },
      update: {},
      create: { key: 'SUPER_ADMIN', name: 'Super Administrator' },
    });
    await prisma.userRole.create({ data: { userId: owner.id, roleId: role.id } });
    const target = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    const repository = createAdminRoleRepository(prisma, { coordinateMfa: true });
    const mutate = (operation) =>
      repository.setAdminRole({
        actorId: owner.id,
        expectedPasswordHash: owner.passwordHash,
        email: target.email,
        action: operation,
      });
    const audit = () =>
      prisma.adminAuditLog.findMany({
        where: { actorUserId: owner.id, resourceId: user.id },
      });
    const input = {
      actorId: owner.id,
      expectedPasswordHash: owner.passwordHash,
      email: target.email,
      action: 'revoke',
    };
    await action({ mutate, audit, input });
  } finally {
    await prisma.adminAuditLog.deleteMany({ where: { actorUserId: owner.id } });
    await prisma.user.delete({ where: { id: owner.id } });
  }
}

describeDatabase('MFA challenge and session PostgreSQL atomicity', () => {
  it('enforces the failed-code budget across concurrent challenge completions', async () => {
    await withFixture(async ({ user, assignPrivilege, key }) => {
      await assignPrivilege();
      const password = 'disposable-fixture-password-605';
      const account = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      const auth = createAuthService({
        repository: {
          findUserByEmailForLogin: async () => null,
          async createUser(input) {
            await prisma.user.update({
              where: { id: user.id },
              data: { passwordHash: input.passwordHash },
            });
            return user;
          },
          createEmailVerificationToken: async () => {},
        },
        issueAccessToken: () => 'unused',
      });
      const credentials = { email: account.email, password };
      await auth.register(credentials);
      await prisma.mfaChallenge.deleteMany({ where: { userId: user.id } });
      const signAccessToken = vi.fn(async () => 'fixture-signed-access');
      const service = createMfaDatabaseLoginService({
        prismaClient: prisma,
        encryptionKey: key,
        signAccessToken,
        admitPassword: async () => true,
        enabled: true,
      });
      const first = await service.begin(credentials);
      const second = await service.begin(credentials);
      if (!('challengeToken' in first) || !('challengeToken' in second)) {
        throw new Error('Expected two challenges.');
      }
      // Choose a code outside the accepted TOTP window, with a margin for test runtime.
      const now = Date.now();
      const validCodes = new Set(
        Array.from({ length: 11 }, (_, i) => codeAt(now + (i - 5) * 30_000)),
      );
      const wrong = Array.from({ length: 12 }, (_, i) => String(i).padStart(6, '0')).find(
        (code) => !validCodes.has(code),
      );
      if (!wrong) throw new Error('Expected an invalid fixture code.');
      const results = await Promise.all(
        Array.from({ length: 6 }, (_, i) =>
          service.login({
            credentials,
            challengeToken: i % 2 === 0 ? first.challengeToken : second.challengeToken,
            code: wrong,
          }),
        ),
      );
      expect(results).toEqual(Array.from({ length: 6 }, () => ({ decision: 'DENY' })));
      const where = { userId: user.id, purpose: 'ADMIN_LOGIN' };
      const totals = await prisma.mfaChallenge.aggregate({ where, _sum: { attempts: true } });
      expect(totals._sum.attempts).toBe(5);
      const records = await prisma.mfaChallenge.findMany({ where });
      expect(records.every((record) => record.attempts > 0)).toBe(true);
      const third = await service.begin(credentials);
      if (!('challengeToken' in third)) throw new Error('Expected a third challenge.');
      expect(
        await service.login({
          credentials,
          challengeToken: third.challengeToken,
          code: codeAt(Date.now()),
        }),
      ).toEqual({ decision: 'DENY' });
      expect(await prisma.authSession.count({ where: { userId: user.id } })).toBe(0);
      expect(await prisma.mfaSessionAssurance.count({ where: { userId: user.id } })).toBe(0);
      expect(signAccessToken).not.toHaveBeenCalled();
    });
  });

  it('enforces the account challenge budget across concurrent database login requests', async () => {
    await withFixture(async ({ user, assignPrivilege }) => {
      await assignPrivilege();
      const password = 'disposable-fixture-password-602';
      const account = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      // Reuse the server's Argon2id registration hashing without creating another account.
      const auth = createAuthService({
        repository: {
          findUserByEmailForLogin: async () => null,
          async createUser(input) {
            await prisma.user.update({
              where: { id: user.id },
              data: { passwordHash: input.passwordHash },
            });
            return user;
          },
          createEmailVerificationToken: async () => {},
        },
        issueAccessToken: () => 'unused',
      });
      const credentials = { email: account.email, password };
      await auth.register(credentials);
      await prisma.mfaChallenge.deleteMany({ where: { userId: user.id } });
      const signAccessToken = vi.fn(async () => 'fixture-signed-access');
      const service = createMfaDatabaseLoginService({
        prismaClient: prisma,
        encryptionKey: randomBytes(32),
        signAccessToken,
        admitPassword: async () => true,
        enabled: true,
      });
      const results = await Promise.all(
        Array.from({ length: 5 }, () => service.begin(credentials)),
      );
      expect(results.filter((result) => result.decision === 'MFA_CHALLENGE')).toHaveLength(3);
      expect(results.filter((result) => result.decision === 'DENY')).toHaveLength(2);
      const where = { userId: user.id, purpose: 'ADMIN_LOGIN' };
      expect(await prisma.mfaChallenge.count({ where })).toBe(3);
      await prisma.mfaChallenge.updateMany({
        where,
        data: { consumedAt: new Date() },
      });
      expect(await service.begin(credentials)).toEqual({ decision: 'DENY' });
      // Move the persisted timestamps outside the rolling window rather than sleep.
      await prisma.mfaChallenge.updateMany({
        where,
        data: { createdAt: new Date(0) },
      });
      expect(await service.begin(credentials)).toMatchObject({ decision: 'MFA_CHALLENGE' });
      expect(await prisma.mfaChallenge.count({ where })).toBe(4);
      expect(await prisma.authSession.count({ where: { userId: user.id } })).toBe(0);
      expect(signAccessToken).not.toHaveBeenCalled();
    });
  });

  for (const privileged of [false, true]) {
    it(`rejects an expired ${privileged ? 'privileged' : 'ordinary'} session after lock wait`, async () => {
      await withFixture(async ({ lock, user, assignPrivilege }) => {
        if (privileged) await assignPrivilege();
        const currentHash = hash();
        const persistence = createMfaSessionPersistence();
        const now = new Date();
        const session = await lock.withAccountLock(user.id, (tx) =>
          persistence.persist({
            userId: user.id,
            assurance: privileged ? 'MFA_VERIFIED' : 'PASSWORD_ONLY',
            refreshTokenHash: currentHash,
            expiresAt: new Date(now.getTime() + 60_000),
            now,
            tx,
          }),
        );

        // Hold the real account lock and move the expiry into the past before release.
        // The competing transaction must evaluate eligibility after acquiring the lock.
        const holderReady = deferredSignal();
        const release = deferredSignal();
        const holder = lock.withAccountLock(user.id, async (tx) => {
          holderReady.resolve();
          await release.promise;
          await tx.authSession.update({
            where: { id: session.id },
            data: { expiresAt: new Date(0) },
          });
        });
        // Observe holder failures too, so acquisition failure cannot strand the test.
        await Promise.race([holderReady.promise, holder]);
        const attempting = deferredSignal();
        const contender = createMfaAccountLockCoordinator({
          prismaClient: {
            $transaction: (action) =>
              prisma.$transaction((tx) => {
                attempting.resolve();
                return action(tx);
              }),
          },
        });
        const rotate = privileged ? contender.rotate : contender.rotateOrdinary;
        const rotation = rotate({
          userId: user.id,
          sessionId: session.id,
          currentHash,
          nextHash: hash(),
          now,
        });
        try {
          await Promise.race([attempting.promise, rotation]);
        } finally {
          release.resolve();
          await holder;
        }
        expect(await rotation).toBe(false);
        const stored = await prisma.authSession.findUniqueOrThrow({
          where: { id: session.id },
        });
        expect(stored.refreshTokenHash).toBe(currentHash);
        expect(stored.revokedAt).toBeNull();
      });
    });
  }

  it('reconciles a committed privileged refresh after losing confirmation', async () => {
    await withFixture(async ({ lock, user, assignPrivilege, persist }) => {
      await assignPrivilege();
      const token = randomBytes(48).toString('base64url');
      const refreshTokenHash = createHash('sha256').update(token).digest('hex');
      const session = await lock.withAccountLock(user.id, (tx) => persist(tx, refreshTokenHash));
      const other = await lock.withAccountLock(user.id, (tx) => persist(tx));
      const signAccessToken = vi.fn(async () => 'fixture-signed-access');
      const service = createMfaDatabaseRefreshService({
        prismaClient: loseFirstCommitConfirmation(),
        signAccessToken,
        enabled: true,
      });
      await expect(service.refresh(token)).rejects.toThrow('simulated lost commit confirmation');
      const stored = await prisma.authSession.findUniqueOrThrow({
        where: { id: session.id },
        include: { mfaAssurance: true },
      });
      expect(stored.refreshTokenHash).not.toBe(refreshTokenHash);
      expect(stored.revokedAt).toBeInstanceOf(Date);
      expect(stored.mfaAssurance?.revokedAt).toEqual(stored.revokedAt);
      expect(await service.refresh(token)).toEqual({ decision: 'DENY' });
      expect(signAccessToken).not.toHaveBeenCalled();
      const untouched = await prisma.authSession.findUniqueOrThrow({
        where: { id: other.id },
        include: { mfaAssurance: true },
      });
      expect(untouched.revokedAt).toBeNull();
      expect(untouched.mfaAssurance?.revokedAt).toBeNull();
    });
  });

  it('reconciles a committed privileged login after losing confirmation', async () => {
    await withFixture(async (fixture) => {
      const { lock, user, assignPrivilege, persist, issueChallenge, code } = fixture;
      await assignPrivilege();
      const other = await lock.withAccountLock(user.id, (tx) => persist(tx));
      const { challengeToken } = await issueChallenge();
      const factorRepository = createMfaFactorVerificationRepository({ prismaClient: prisma });
      const uncertainLock = createMfaAccountLockCoordinator({
        prismaClient: loseFirstCommitConfirmation(),
      });
      const issueAccessToken = vi.fn(async () => 'fixture-signed-access');
      const service = createMfaCommittedLoginService({
        enabled: true,
        authenticatePassword: async () => ({
          userId: user.id,
          passwordHash: 'fixture-password-hash',
        }),
        sessionPolicy: createMfaPrivilegedSessionPolicy({ factorRepository }),
        withAccountLock: uncertainLock.withAccountLock,
        completeMfaChallenge: ({ tx, challengeToken }) =>
          fixture.completeChallenge(tx, challengeToken),
        issueAccessToken,
      });
      await expect(service.login({ challengeToken, code })).rejects.toThrow(
        'simulated lost commit confirmation',
      );
      const stored = await prisma.authSession.findMany({
        where: { userId: user.id, id: { not: other.id } },
        include: { mfaAssurance: true },
      });
      expect(stored).toHaveLength(1);
      expect(stored[0].revokedAt).toBeInstanceOf(Date);
      expect(stored[0].mfaAssurance?.revokedAt).toEqual(stored[0].revokedAt);
      expect(await service.login({ challengeToken, code })).toEqual({ decision: 'DENY' });
      expect(issueAccessToken).not.toHaveBeenCalled();
      const untouched = await prisma.authSession.findUniqueOrThrow({
        where: { id: other.id },
        include: { mfaAssurance: true },
      });
      expect(untouched.revokedAt).toBeNull();
      expect(untouched.mfaAssurance?.revokedAt).toBeNull();
    });
  });

  it('revokes a failed privileged refresh without revoking another session', async () => {
    await withFixture(async ({ lock, user, assignPrivilege, persist }) => {
      await assignPrivilege();
      const token = randomBytes(48).toString('base64url');
      const refreshTokenHash = createHash('sha256').update(token).digest('hex');
      const session = await lock.withAccountLock(user.id, (tx) => persist(tx, refreshTokenHash));
      const other = await lock.withAccountLock(user.id, (tx) => persist(tx));
      const signAccessToken = vi.fn(async () => {
        throw new Error('forced signing failure');
      });
      const service = createMfaDatabaseRefreshService({
        prismaClient: prisma,
        signAccessToken,
        enabled: true,
      });
      await expect(service.refresh(token)).rejects.toThrow('forced signing failure');
      const stored = await prisma.authSession.findUniqueOrThrow({
        where: { id: session.id },
        include: { mfaAssurance: true },
      });
      expect(stored.refreshTokenHash).not.toBe(refreshTokenHash);
      expect(stored.revokedAt).toBeInstanceOf(Date);
      expect(stored.mfaAssurance?.revokedAt).toEqual(stored.revokedAt);
      expect(await service.refresh(token)).toEqual({ decision: 'DENY' });
      expect(signAccessToken).toHaveBeenCalledOnce();
      const untouched = await prisma.authSession.findUniqueOrThrow({
        where: { id: other.id },
        include: { mfaAssurance: true },
      });
      expect(untouched.revokedAt).toBeNull();
      expect(untouched.mfaAssurance?.revokedAt).toBeNull();
    });
  });

  it('revokes a failed privileged login after committing its challenge and session', async () => {
    await withFixture(async (fixture) => {
      const { lock, user, assignPrivilege, persist, issueChallenge, code } = fixture;
      await assignPrivilege();
      const other = await lock.withAccountLock(user.id, (tx) => persist(tx));
      const { challengeToken } = await issueChallenge();
      const factorRepository = createMfaFactorVerificationRepository({ prismaClient: prisma });
      const issueAccessToken = vi.fn(async () => {
        throw new Error('forced login signing failure');
      });
      const service = createMfaCommittedLoginService({
        enabled: true,
        authenticatePassword: async () => ({
          userId: user.id,
          passwordHash: 'fixture-password-hash',
        }),
        sessionPolicy: createMfaPrivilegedSessionPolicy({ factorRepository }),
        withAccountLock: lock.withAccountLock,
        completeMfaChallenge: ({ tx, challengeToken }) =>
          fixture.completeChallenge(tx, challengeToken),
        issueAccessToken,
      });
      await expect(service.login({ challengeToken, code })).rejects.toThrow(
        'forced login signing failure',
      );
      const stored = await prisma.authSession.findMany({
        where: { userId: user.id, id: { not: other.id } },
        include: { mfaAssurance: true },
      });
      expect(stored).toHaveLength(1);
      expect(stored[0].revokedAt).toBeInstanceOf(Date);
      expect(stored[0].mfaAssurance?.revokedAt).toEqual(stored[0].revokedAt);
      expect(await service.login({ challengeToken, code })).toEqual({ decision: 'DENY' });
      expect(issueAccessToken).toHaveBeenCalledOnce();
      const untouched = await prisma.authSession.findUniqueOrThrow({
        where: { id: other.id },
        include: { mfaAssurance: true },
      });
      expect(untouched.revokedAt).toBeNull();
      expect(untouched.mfaAssurance?.revokedAt).toBeNull();
    });
  });

  it('rotates an ordinary refresh credential exactly once through the database service', async () => {
    await withFixture(async ({ lock, user, now }) => {
      const token = randomBytes(48).toString('base64url');
      const refreshTokenHash = createHash('sha256').update(token).digest('hex');
      const persistence = createMfaSessionPersistence();
      const session = await lock.withAccountLock(user.id, (tx) =>
        persistence.persist({
          userId: user.id,
          assurance: 'PASSWORD_ONLY',
          refreshTokenHash,
          expiresAt: new Date(now.getTime() + 60_000),
          now,
          tx,
        }),
      );
      const signAccessToken = vi.fn(async () => 'fixture-signed-access');
      const service = createMfaDatabaseRefreshService({
        prismaClient: prisma,
        signAccessToken,
        enabled: true,
      });
      const results = await Promise.all([service.refresh(token), service.refresh(token)]);
      const issued = results.filter((result) => result.decision === 'ISSUED');
      expect(issued).toHaveLength(1);
      expect(results).toContainEqual({ decision: 'DENY' });
      expect(signAccessToken).toHaveBeenCalledTimes(1);
      expect(signAccessToken).toHaveBeenCalledWith({ sub: user.id, sid: session.id });
      const winner = issued[0];
      if (!('refreshToken' in winner)) throw new Error('Expected issued credentials.');
      const stored = await prisma.authSession.findUniqueOrThrow({
        where: { id: session.id },
      });
      const nextHash = createHash('sha256').update(winner.refreshToken).digest('hex');
      expect(stored.refreshTokenHash).toBe(nextHash);
      expect(stored.refreshTokenHash).not.toBe(refreshTokenHash);
      expect(await service.refresh(token)).toEqual({ decision: 'DENY' });
      await lock.revokeAll({ userId: user.id, now: new Date() });
      expect(await service.refresh(winner.refreshToken)).toEqual({ decision: 'DENY' });
      expect(signAccessToken).toHaveBeenCalledTimes(1);
    });
  });

  it('requires persisted privileged assurance through the database refresh service', async () => {
    await withFixture(async ({ lock, user, assignPrivilege, persist, now }) => {
      await assignPrivilege();
      const token = randomBytes(48).toString('base64url');
      const refreshTokenHash = createHash('sha256').update(token).digest('hex');
      const session = await lock.withAccountLock(user.id, (tx) => persist(tx, refreshTokenHash));
      const signAccessToken = vi.fn(async () => 'fixture-signed-access');
      const service = createMfaDatabaseRefreshService({
        prismaClient: prisma,
        signAccessToken,
        enabled: true,
      });
      const result = await service.refresh(token);
      expect(result.decision).toBe('ISSUED');
      expect(signAccessToken).toHaveBeenCalledWith({ sub: user.id, sid: session.id });
      if (!('refreshToken' in result)) throw new Error('Expected issued credentials.');
      await lock.withAccountLock(user.id, (tx) =>
        tx.mfaSessionAssurance.updateMany({
          where: { userId: user.id, sessionId: session.id },
          data: { revokedAt: now },
        }),
      );
      const stored = await prisma.authSession.findUniqueOrThrow({
        where: { id: session.id },
      });
      expect(stored.revokedAt).toBeNull();
      expect(await service.refresh(result.refreshToken)).toEqual({ decision: 'DENY' });
      const unchanged = await prisma.authSession.findUniqueOrThrow({
        where: { id: session.id },
      });
      expect(unchanged.refreshTokenHash).toBe(stored.refreshTokenHash);
      expect(signAccessToken).toHaveBeenCalledTimes(1);
    });
  });

  it('validates access session ownership, expiry and committed revocation in PostgreSQL', async () => {
    await withFixture(async ({ lock, user, persist, now }) => {
      const session = await lock.withAccountLock(user.id, (tx) => persist(tx));
      const repository = createMfaAccessSessionRepository({ prismaClient: prisma });
      const input = { userId: user.id, sessionId: session.id, now: now.getTime() };
      expect(await repository.isActive(input)).toBe(true);
      expect(await repository.isActive({ ...input, userId: 'other-user' })).toBe(false);
      expect(await repository.isActive({ ...input, sessionId: 'other-session' })).toBe(false);
      const expired = { ...input, now: session.expiresAt.getTime() };
      expect(await repository.isActive(expired)).toBe(false);
      await lock.revokeAll({ userId: user.id, now });
      expect(await repository.isActive(input)).toBe(false);
    });
  });

  it('rejects sessions when current account eligibility changes in PostgreSQL', async () => {
    await withFixture(async ({ lock, user, persist, now }) => {
      const session = await lock.withAccountLock(user.id, (tx) => persist(tx));
      const repository = createMfaAccessSessionRepository({ prismaClient: prisma });
      const input = { userId: user.id, sessionId: session.id, now: now.getTime() };
      expect(await repository.isActive(input)).toBe(true);
      for (const data of [
        { status: 'SUSPENDED' },
        { status: 'DEACTIVATED' },
        { status: 'ACTIVE', emailVerifiedAt: null },
        { emailVerifiedAt: new Date(now.getTime() + 1_000) },
        { emailVerifiedAt: now, deletedAt: now },
      ]) {
        await prisma.user.update({
          where: { id: user.id },
          data: /** @type {any} */ (data),
        });
        expect(await repository.isActive(input)).toBe(false);
      }
    });
  });

  it('rolls back role removal and revocation when the audit write fails', async () => {
    await withFixture(async ({ lock, user, assignPrivilege, persist, now }) => {
      await assignPrivilege();
      await withRoleMutation(user, async ({ mutate, audit, input }) => {
        const currentHash = hash();
        const session = await lock.withAccountLock(user.id, (tx) => persist(tx, currentHash));
        // Use a real transaction and inject failure only at the audit boundary.
        const database = {
          user: prisma.user,
          $transaction: (action) =>
            prisma.$transaction((tx) =>
              action({
                $queryRaw: tx.$queryRaw.bind(tx),
                user: tx.user,
                role: tx.role,
                userRole: tx.userRole,
                authSession: tx.authSession,
                mfaSessionAssurance: tx.mfaSessionAssurance,
                mfaChallenge: tx.mfaChallenge,
                mfaTotpCredential: tx.mfaTotpCredential,
                adminAuditLog: {
                  create: async (args) => {
                    await tx.adminAuditLog.create(args);
                    throw new Error('forced audit rollback');
                  },
                },
              }),
            ),
        };
        const repository = createAdminRoleRepository(/** @type {any} */ (database), {
          coordinateMfa: true,
        });
        await expect(repository.setAdminRole(input)).rejects.toThrow('forced audit rollback');
        const stored = await prisma.authSession.findUniqueOrThrow({
          where: { id: session.id },
          include: { mfaAssurance: true },
        });
        expect(stored.revokedAt).toBeNull();
        expect(stored.mfaAssurance?.revokedAt).toBeNull();
        expect(await audit()).toHaveLength(0);
        const refresh = { userId: user.id, sessionId: session.id, currentHash, now };
        expect(await lock.rotate({ ...refresh, nextHash: hash() })).toBe(true);
        expect(await mutate('revoke')).toMatchObject({ changed: true });
        expect(await audit()).toHaveLength(1);
      });
    });
  });

  it('rejects unauthorized role changes without revoking sessions or writing audits', async () => {
    await withFixture(async ({ lock, user, assignPrivilege, persist }) => {
      await assignPrivilege();
      await withRoleMutation(user, async ({ audit, input }) => {
        const session = await lock.withAccountLock(user.id, (tx) => persist(tx));
        const repository = createAdminRoleRepository(prisma, { coordinateMfa: true });
        await expect(
          repository.setAdminRole({ ...input, expectedPasswordHash: 'stale-hash' }),
        ).rejects.toThrow('Owner authorization has changed');
        const ordinaryActor = {
          ...input,
          actorId: user.id,
          expectedPasswordHash: 'fixture-password-hash',
        };
        await expect(repository.setAdminRole(ordinaryActor)).rejects.toThrow(
          'Owner authorization has changed',
        );
        const stored = await prisma.authSession.findUniqueOrThrow({
          where: { id: session.id },
          include: { mfaAssurance: true },
        });
        expect(stored.revokedAt).toBeNull();
        expect(stored.mfaAssurance?.revokedAt).toBeNull();
        expect(await audit()).toHaveLength(0);
        const roles = await prisma.userRole.count({
          where: { userId: user.id, role: { key: 'ADMIN' } },
        });
        expect(roles).toBe(1);
      });
    });
  });

  it('revokes administrator sessions even when role removal overlaps refresh', async () => {
    await withFixture(async ({ lock, user, assignPrivilege, persist, now }) => {
      await assignPrivilege();
      await withRoleMutation(user, async ({ mutate, audit }) => {
        const currentHash = hash();
        const session = await lock.withAccountLock(user.id, (tx) => persist(tx, currentHash));
        const input = {
          userId: user.id,
          sessionId: session.id,
          currentHash,
          nextHash: hash(),
          now,
        };
        const [change] = await Promise.all([mutate('revoke'), lock.rotate(input)]);
        expect(change).toEqual({ changed: true, role: 'ADMIN', action: 'revoke' });
        const stored = await prisma.authSession.findUniqueOrThrow({
          where: { id: session.id },
          include: { mfaAssurance: true },
        });
        expect(stored.revokedAt).toBeInstanceOf(Date);
        expect(stored.mfaAssurance?.revokedAt).toEqual(stored.revokedAt);
        const retry = { ...input, currentHash: stored.refreshTokenHash, nextHash: hash() };
        expect(await lock.rotate(retry)).toBe(false);
        expect(await mutate('revoke')).toMatchObject({ changed: false });
        const records = await audit();
        expect(records).toHaveLength(1);
        expect(records[0]).toMatchObject({ action: 'ADMIN_ROLE_REVOKED' });
      });
    });
  });

  it('requires a new privileged login when role elevation overlaps ordinary issuance', async () => {
    await withFixture(async ({ user, boundary }) => {
      await withRoleMutation(user, async ({ mutate, audit }) => {
        const [change] = await Promise.all([mutate('grant'), boundary.issue()]);
        expect(change).toEqual({ changed: true, role: 'ADMIN', action: 'grant' });
        const active = await prisma.authSession.count({
          where: { userId: user.id, revokedAt: null },
        });
        expect(active).toBe(0);
        expect(await boundary.issue()).toEqual({ decision: 'DENY' });
        expect(await mutate('grant')).toMatchObject({ changed: false });
        const records = await audit();
        expect(records).toHaveLength(1);
        expect(records[0]).toMatchObject({ action: 'ADMIN_ROLE_GRANTED' });
      });
    });
  });

  it('serializes competing refresh rotations and account-wide revocation', async () => {
    await withFixture(async ({ lock, user, assignPrivilege, persist, now }) => {
      await assignPrivilege();
      const currentHash = hash();
      const session = await lock.withAccountLock(user.id, (tx) => persist(tx, currentHash));
      const input = { userId: user.id, sessionId: session.id, currentHash, now };
      const nextHash = hash();
      const otherHash = hash();
      const results = await Promise.all([
        lock.rotate({ ...input, nextHash }),
        lock.rotate({ ...input, nextHash: otherHash }),
      ]);
      expect(results.filter(Boolean)).toHaveLength(1);
      const winningHash = results[0] ? nextHash : otherHash;
      const revoked = await lock.revokeAll({ userId: user.id, now });
      expect(revoked).toEqual({ revokedSessions: 1, revokedAssurances: 1 });
      const replay = { ...input, currentHash: winningHash, nextHash: hash() };
      expect(await lock.rotate(replay)).toBe(false);
      const stored = await prisma.authSession.findUniqueOrThrow({
        where: { id: session.id },
        include: { mfaAssurance: true },
      });
      expect(stored.refreshTokenHash).toBe(winningHash);
      expect(stored.revokedAt).toEqual(now);
      expect(stored.mfaAssurance?.revokedAt).toEqual(now);
    });
  });

  it('rejects refresh after revocation even when the requests overlap', async () => {
    await withFixture(async ({ lock, user, assignPrivilege, persist, now }) => {
      await assignPrivilege();
      const currentHash = hash();
      const session = await lock.withAccountLock(user.id, (tx) => persist(tx, currentHash));
      const input = {
        userId: user.id,
        sessionId: session.id,
        currentHash,
        nextHash: hash(),
        now,
      };
      const [revoked] = await Promise.all([
        lock.revokeAll({ userId: user.id, now }),
        lock.rotate(input),
      ]);
      expect(revoked).toEqual({ revokedSessions: 1, revokedAssurances: 1 });
      const stored = await prisma.authSession.findUniqueOrThrow({
        where: { id: session.id },
        include: { mfaAssurance: true },
      });
      expect(stored.revokedAt).toEqual(now);
      expect(stored.mfaAssurance?.revokedAt).toEqual(now);
      const retry = { ...input, currentHash: stored.refreshTokenHash, nextHash: hash() };
      expect(await lock.rotate(retry)).toBe(false);
    });
  });

  it('enforces privileged challenge requirements through the real issuance boundary', async () => {
    await withFixture(async ({ assignPrivilege, boundary, issueChallenge, code, read }) => {
      await assignPrivilege();
      expect(await boundary.issue()).toEqual({ decision: 'DENY' });
      expect(await read()).toMatchObject({ sessions: 0, assurances: 0 });
      const { challengeToken } = await issueChallenge();
      const input = { challengeToken, code };
      const results = await Promise.all([boundary.issue(input), boundary.issue(input)]);
      expect(results.filter((result) => result.id)).toHaveLength(1);
      expect(results).toContainEqual({ decision: 'DENY' });
      expect(await boundary.issue(input)).toEqual({ decision: 'DENY' });
      expect(await read()).toMatchObject({ sessions: 1, assurances: 1 });
    });
  });

  it('persists an ordinary password-only session without privileged assurance', async () => {
    await withFixture(async ({ boundary, read }) => {
      expect(await boundary.issue()).toMatchObject({ id: expect.any(String) });
      expect(await read()).toMatchObject({ sessions: 1, assurances: 0 });
    });
  });

  it('rolls back cryptographic verification and permits only one committed issuance', async () => {
    await withFixture(async (fixture) => {
      const { lock, user, issueChallenge, completeChallenge, persist, readCounter, read } = fixture;
      const { challengeToken } = await issueChallenge();
      const second = await issueChallenge();
      await expect(
        lock.withAccountLock(user.id, async (tx) => {
          expect(await completeChallenge(tx, challengeToken)).toBe(true);
          await persist(tx);
          throw new Error('forced cryptographic rollback');
        }),
      ).rejects.toThrow('forced cryptographic rollback');
      expect(await readCounter()).toBe(-1);
      expect(await read()).toMatchObject({ sessions: 0, assurances: 0 });

      const attempt = (token) =>
        lock.withAccountLock(user.id, async (tx) => {
          if (!(await completeChallenge(tx, token))) return null;
          return persist(tx);
        });
      const results = await Promise.all([attempt(challengeToken), attempt(challengeToken)]);
      expect(results.filter(Boolean)).toHaveLength(1);
      expect(await readCounter()).toBeGreaterThan(-1);
      expect(await attempt(challengeToken)).toBeNull();
      expect(await attempt(second.challengeToken)).toBeNull();
      expect(await read()).toMatchObject({ sessions: 1, assurances: 1 });
    });
  });

  it('rolls back the accepted counter along with challenge, session and assurance', async () => {
    await withFixture(async (fixture) => {
      const { lock, user, consumeCounter, readCounter, consume, persist, read } = fixture;
      await expect(
        lock.withAccountLock(user.id, async (tx) => {
          expect(await consumeCounter(tx)).toBe(true);
          expect(await consume(tx)).toBe(true);
          await persist(tx);
          throw new Error('forced counter rollback');
        }),
      ).rejects.toThrow('forced counter rollback');
      expect(await readCounter()).toBe(-1);
      expect(await read()).toMatchObject({
        challenge: { consumedAt: null },
        sessions: 0,
        assurances: 0,
      });

      await lock.withAccountLock(user.id, async (tx) => {
        expect(await consumeCounter(tx)).toBe(true);
        expect(await consume(tx)).toBe(true);
        return persist(tx);
      });
      expect(await readCounter()).toBe(100);
      expect(await read()).toMatchObject({ sessions: 1, assurances: 1 });
    });
  });

  it('permits one concurrent counter claim and rejects the committed replay', async () => {
    await withFixture(async ({ lock, user, consumeCounter, readCounter }) => {
      const attempt = () => lock.withAccountLock(user.id, consumeCounter);
      const results = await Promise.all([attempt(), attempt()]);
      expect(results.filter(Boolean)).toHaveLength(1);
      expect(await readCounter()).toBe(100);
      expect(await attempt()).toBe(false);
    });
  });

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

describeDatabase('coordinated password mutation', () => {
  it('serializes password changes and invalidates outstanding authentication state', async () => {
    await withFixture(async ({ user, lock, persist, read }) => {
      await lock.withAccountLock(user.id, (tx) => persist(tx));
      const tokenHash = hash();
      await prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 60_000) },
      });
      const mutation = createCoordinatedPasswordMutation({ prismaClient: prisma });
      const expectedHash = 'fixture-password-hash';
      const results = await Promise.all([
        mutation.change({ userId: user.id, expectedHash, passwordHash: 'first-new-hash' }),
        mutation.change({ userId: user.id, expectedHash, passwordHash: 'second-new-hash' }),
      ]);
      expect(results.filter(Boolean)).toHaveLength(1);
      const account = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(account.passwordHash).toBe(results[0] ? 'first-new-hash' : 'second-new-hash');
      const activeWhere = { userId: user.id, revokedAt: null };
      expect(await prisma.authSession.count({ where: activeWhere })).toBe(0);
      expect(await prisma.mfaSessionAssurance.count({ where: activeWhere })).toBe(0);
      expect((await read()).challenge.consumedAt).toBeInstanceOf(Date);
      const token = await prisma.passwordResetToken.findUniqueOrThrow({ where: { tokenHash } });
      expect(token.usedAt).toBeInstanceOf(Date);
      expect(await mutation.reset({ tokenHash, passwordHash: 'stale-reset-hash' })).toBeNull();
      const factor = await prisma.mfaTotpCredential.findUniqueOrThrow({
        where: { userId: user.id },
      });
      expect(factor.enabledAt).toBeInstanceOf(Date);
    });
  });

  it('allows only one concurrent reset and removes pending enrollment', async () => {
    await withFixture(async ({ user, lock, persist, read }) => {
      await lock.withAccountLock(user.id, (tx) => persist(tx));
      const tokenHash = hash();
      const otherTokenHash = hash();
      const expiresAt = new Date(Date.now() + 60_000);
      await prisma.passwordResetToken.createMany({
        data: [
          { userId: user.id, tokenHash, expiresAt },
          { userId: user.id, tokenHash: otherTokenHash, expiresAt },
        ],
      });
      await prisma.mfaTotpCredential.update({
        where: { userId: user.id },
        data: { enabledAt: null, pendingExpiresAt: expiresAt },
      });
      const mutation = createCoordinatedPasswordMutation({ prismaClient: prisma });
      const results = await Promise.all([
        mutation.reset({ tokenHash, passwordHash: 'first-reset-hash' }),
        mutation.reset({ tokenHash: otherTokenHash, passwordHash: 'second-reset-hash' }),
      ]);
      expect(results.filter(Boolean)).toHaveLength(1);
      const account = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(account.passwordHash).toBe(results[0] ? 'first-reset-hash' : 'second-reset-hash');
      const activeWhere = { userId: user.id, revokedAt: null };
      expect(await prisma.authSession.count({ where: activeWhere })).toBe(0);
      expect(await prisma.mfaSessionAssurance.count({ where: activeWhere })).toBe(0);
      expect((await read()).challenge.consumedAt).toBeInstanceOf(Date);
      expect(
        await prisma.passwordResetToken.count({ where: { userId: user.id, usedAt: null } }),
      ).toBe(0);
      expect(await prisma.mfaTotpCredential.findUnique({ where: { userId: user.id } })).toBeNull();
    });
  });

  it('rolls back password and invalidation writes together on transaction failure', async () => {
    await withFixture(async ({ user, lock, persist, read }) => {
      await lock.withAccountLock(user.id, (tx) => persist(tx));
      const tokenHash = hash();
      await prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 60_000) },
      });
      const mutation = createCoordinatedPasswordMutation({
        prismaClient: {
          passwordResetToken: prisma.passwordResetToken,
          $transaction: (action) =>
            prisma.$transaction(async (tx) => {
              await action(tx);
              throw new Error('forced password mutation rollback');
            }),
        },
      });
      await expect(mutation.reset({ tokenHash, passwordHash: 'rolled-back-hash' })).rejects.toThrow(
        'forced password mutation rollback',
      );
      const account = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(account.passwordHash).toBe('fixture-password-hash');
      const activeWhere = { userId: user.id, revokedAt: null };
      expect(await prisma.authSession.count({ where: activeWhere })).toBe(1);
      expect(await prisma.mfaSessionAssurance.count({ where: activeWhere })).toBe(1);
      expect((await read()).challenge.consumedAt).toBeNull();
      const token = await prisma.passwordResetToken.findUniqueOrThrow({ where: { tokenHash } });
      expect(token.usedAt).toBeNull();
    });
  });
});

describeDatabase('coordinated MFA enrollment', () => {
  it('rejects a stale password snapshot after a concurrent password change', async () => {
    await withFixture(async ({ user, lock, persist, assignPrivilege, key }) => {
      await assignPrivilege();
      await prisma.mfaTotpCredential.deleteMany({ where: { userId: user.id } });
      const session = await lock.withAccountLock(user.id, (tx) => persist(tx));
      const mutation = createCoordinatedPasswordMutation({ prismaClient: prisma });
      const service = createCoordinatedMfaEnrollment({
        prismaClient: prisma,
        encryptionKey: key,
        async verifyHash(expectedHash) {
          expect(
            await mutation.change({
              userId: user.id,
              expectedHash,
              passwordHash: 'changed-during-enrollment',
            }),
          ).toBe(true);
          return true;
        },
      });
      await expect(
        service.prepare({
          userId: user.id,
          sessionId: session.id,
          password: 'fixture-password',
        }),
      ).rejects.toThrow('MFA enrollment is unavailable.');
      expect(await prisma.mfaTotpCredential.findUnique({ where: { userId: user.id } })).toBeNull();
    });
  });

  it('activates a pending factor once and revokes sessions and challenges', async () => {
    await withFixture(async ({ user, lock, persist, assignPrivilege, key, read }) => {
      await assignPrivilege();
      const session = await lock.withAccountLock(user.id, (tx) => persist(tx));
      await prisma.mfaTotpCredential.update({
        where: { userId: user.id },
        data: {
          enabledAt: null,
          pendingExpiresAt: new Date(Date.now() + 60_000),
          pendingSessionId: session.id,
        },
      });
      const service = createCoordinatedMfaEnrollment({
        prismaClient: prisma,
        encryptionKey: key,
      });
      const input = { userId: user.id, sessionId: session.id, code: codeAt(Date.now()) };
      const results = await Promise.allSettled([service.confirm(input), service.confirm(input)]);
      const completed = results.filter((result) => result.status === 'fulfilled');
      expect(completed).toHaveLength(1);
      expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
      expect(await prisma.mfaRecoveryCode.count({ where: { userId: user.id } })).toBe(10);
      const factor = await prisma.mfaTotpCredential.findUniqueOrThrow({
        where: { userId: user.id },
      });
      expect(factor.enabledAt).toBeInstanceOf(Date);
      expect(factor.pendingSessionId).toBeNull();
      const activeWhere = { userId: user.id, revokedAt: null };
      expect(await prisma.authSession.count({ where: activeWhere })).toBe(0);
      expect(await prisma.mfaSessionAssurance.count({ where: activeWhere })).toBe(0);
      expect((await read()).challenge.consumedAt).toBeInstanceOf(Date);
    });
  });

  it('rejects confirmation and replacement from another active session', async () => {
    await withFixture(async ({ user, lock, persist, assignPrivilege, key }) => {
      await assignPrivilege();
      await prisma.mfaTotpCredential.deleteMany({ where: { userId: user.id } });
      const first = await lock.withAccountLock(user.id, (tx) => persist(tx));
      const second = await lock.withAccountLock(user.id, (tx) => persist(tx));
      const service = createCoordinatedMfaEnrollment({
        prismaClient: prisma,
        encryptionKey: key,
        verifyHash: async () => true,
      });
      const where = { userId: user.id };
      const input = { userId: user.id, sessionId: first.id, password: 'fixture-password' };
      await service.prepare(input);
      const pending = await prisma.mfaTotpCredential.findUniqueOrThrow({ where });
      expect(pending.pendingSessionId).toBe(first.id);

      await expect(service.prepare({ ...input, sessionId: second.id })).rejects.toThrow(
        'MFA enrollment is unavailable.',
      );
      await expect(
        service.confirm({ userId: user.id, sessionId: second.id, code: codeAt(Date.now()) }),
      ).rejects.toThrow('MFA enrollment is unavailable.');
      const unchanged = await prisma.mfaTotpCredential.findUniqueOrThrow({ where });
      expect(unchanged.pendingSessionId).toBe(first.id);
      expect(unchanged.secretEnvelope).toBe(pending.secretEnvelope);
      expect(unchanged.enabledAt).toBeNull();

      await prisma.mfaTotpCredential.update({
        where,
        data: { pendingExpiresAt: new Date(Date.now() - 1000) },
      });
      await service.prepare({ ...input, sessionId: second.id });
      const replaced = await prisma.mfaTotpCredential.findUniqueOrThrow({ where });
      expect(replaced.pendingSessionId).toBe(second.id);
      expect(replaced.secretEnvelope).not.toBe(pending.secretEnvelope);
    });
  });

  it('invalidates pending enrollment on a coordinated privilege change', async () => {
    await withFixture(async ({ user, lock, persist, assignPrivilege, key }) => {
      await assignPrivilege();
      const session = await lock.withAccountLock(user.id, (tx) => persist(tx));
      await prisma.mfaTotpCredential.update({
        where: { userId: user.id },
        data: {
          enabledAt: null,
          pendingExpiresAt: new Date(Date.now() + 60_000),
          pendingSessionId: session.id,
        },
      });
      const service = createCoordinatedMfaEnrollment({
        prismaClient: prisma,
        encryptionKey: key,
      });
      await withRoleMutation(user, async ({ mutate }) => {
        await mutate('revoke');
        await mutate('grant');
        await expect(
          service.confirm({
            userId: user.id,
            sessionId: session.id,
            code: codeAt(Date.now()),
          }),
        ).rejects.toThrow('MFA enrollment is unavailable.');
      });
      expect(await prisma.mfaTotpCredential.findUnique({ where: { userId: user.id } })).toBeNull();
      expect(await prisma.mfaRecoveryCode.count({ where: { userId: user.id } })).toBe(0);
    });
  });
});

describeDatabase('coordinated password reset issuance', () => {
  it('keeps only one usable token after concurrent issuance and consumes it once', async () => {
    await withFixture(async ({ user }) => {
      const account = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      const issue = createCoordinatedPasswordResetIssuance({ prismaClient: prisma });
      const results = await Promise.all([issue(account.email), issue(account.email)]);
      expect(results.filter(Boolean)).toHaveLength(2);
      const tokens = await prisma.passwordResetToken.findMany({
        where: { userId: user.id },
      });
      expect(tokens).toHaveLength(2);
      const usable = tokens.filter((token) => token.usedAt === null);
      expect(usable).toHaveLength(1);
      const mutation = createCoordinatedPasswordMutation({ prismaClient: prisma });
      const resets = await Promise.all(
        results.map((result) => {
          if (!result) throw new Error('Expected reset issuance.');
          const tokenHash = createHash('sha256').update(result.resetToken).digest('hex');
          return mutation.reset({ tokenHash, passwordHash: 'fixture-reset-hash' });
        }),
      );
      expect(resets.filter(Boolean)).toHaveLength(1);
      expect(
        await prisma.passwordResetToken.count({ where: { userId: user.id, usedAt: null } }),
      ).toBe(0);
    });
  });

  it('rejects issuance from a snapshot taken before a password mutation', async () => {
    await withFixture(async ({ user }) => {
      const account = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      const mutation = createCoordinatedPasswordMutation({ prismaClient: prisma });
      const issue = createCoordinatedPasswordResetIssuance({
        prismaClient: {
          user: {
            async findUnique(input) {
              const snapshot = await prisma.user.findUnique(input);
              expect(
                await mutation.change({
                  userId: user.id,
                  expectedHash: account.passwordHash,
                  passwordHash: 'changed-before-issuance',
                }),
              ).toBe(true);
              return snapshot;
            },
          },
          $transaction: (action) => prisma.$transaction(action),
        },
      });
      expect(await issue(account.email)).toBeNull();
      expect(await prisma.passwordResetToken.count({ where: { userId: user.id } })).toBe(0);
    });
  });

  it('preserves the previous token if replacement issuance rolls back', async () => {
    await withFixture(async ({ user }) => {
      const account = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      const issue = createCoordinatedPasswordResetIssuance({ prismaClient: prisma });
      const first = await issue(account.email);
      if (!first) throw new Error('Expected reset issuance.');
      const tokenHash = createHash('sha256').update(first.resetToken).digest('hex');
      const failingIssue = createCoordinatedPasswordResetIssuance({
        prismaClient: {
          user: prisma.user,
          $transaction: (action) =>
            prisma.$transaction(async (tx) => {
              await action(tx);
              throw new Error('forced reset issuance rollback');
            }),
        },
      });
      await expect(failingIssue(account.email)).rejects.toThrow('forced reset issuance rollback');
      const tokens = await prisma.passwordResetToken.findMany({ where: { userId: user.id } });
      expect(tokens).toHaveLength(1);
      expect(tokens[0]).toMatchObject({ tokenHash, usedAt: null });
    });
  });
});

describeDatabase('persistent MFA enrollment attempt budgets', () => {
  it('limits concurrent password checks and preserves failed submissions', async () => {
    await withFixture(async ({ user, lock, persist, assignPrivilege, key }) => {
      await assignPrivilege();
      const session = await lock.withAccountLock(user.id, (tx) => persist(tx));
      const verifyHash = vi.fn(async () => false);
      const service = createCoordinatedMfaEnrollment({
        prismaClient: prisma,
        encryptionKey: key,
        verifyHash,
      });
      const input = {
        userId: user.id,
        sessionId: session.id,
        password: 'fixture-wrong-password',
      };
      const results = await Promise.allSettled(
        Array.from({ length: 8 }, () => service.prepare(input)),
      );
      expect(results.every((result) => result.status === 'rejected')).toBe(true);
      expect(verifyHash).toHaveBeenCalledTimes(5);
      const where = { userId: user.id };
      const budget = await prisma.mfaEnrollmentBudget.findUniqueOrThrow({ where });
      expect(budget.prepareAttempts).toBe(5);
      expect(budget.confirmAttempts).toBe(0);
    });
  });

  it('retains failed code reservations across enrollment restarts', async () => {
    await withFixture(async ({ user, lock, persist, assignPrivilege, key }) => {
      await assignPrivilege();
      const session = await lock.withAccountLock(user.id, (tx) => persist(tx));
      await prisma.mfaTotpCredential.deleteMany({ where: { userId: user.id } });
      const service = createCoordinatedMfaEnrollment({
        prismaClient: prisma,
        encryptionKey: key,
        verifyHash: async () => true,
      });
      const prepare = { userId: user.id, sessionId: session.id, password: 'fixture-password' };
      const confirm = { userId: user.id, sessionId: session.id, code: 'invalid' };
      await service.prepare(prepare);
      const attempts = await Promise.allSettled(
        Array.from({ length: 7 }, () => service.confirm(confirm)),
      );
      expect(attempts.every((result) => result.status === 'rejected')).toBe(true);
      await service.prepare(prepare);
      await expect(service.confirm(confirm)).rejects.toThrow('MFA enrollment is unavailable.');
      const where = { userId: user.id };
      const budget = await prisma.mfaEnrollmentBudget.findUniqueOrThrow({ where });
      expect(budget.prepareAttempts).toBe(2);
      expect(budget.confirmAttempts).toBe(5);
      expect(await prisma.mfaRecoveryCode.count({ where })).toBe(0);
      await prisma.mfaEnrollmentBudget.update({
        where,
        data: { windowStart: new Date(Date.now() - 16 * 60_000) },
      });
      await expect(service.confirm(confirm)).rejects.toThrow('MFA confirmation failed.');
      const refreshed = await prisma.mfaEnrollmentBudget.findUniqueOrThrow({ where });
      expect(refreshed.prepareAttempts).toBe(0);
      expect(refreshed.confirmAttempts).toBe(1);
    });
  });

  it('cleans expired enrollment budgets while preserving current records', async () => {
    await withFixture(async ({ user }) => {
      const where = { userId: user.id };
      await prisma.mfaEnrollmentBudget.create({
        data: {
          ...where,
          windowStart: new Date(),
          prepareAttempts: 1,
          confirmAttempts: 0,
        },
      });
      const cleanup = createMfaEnrollmentBudgetCleanup({ prismaClient: prisma, batchSize: 1 });
      await cleanup();
      expect(await prisma.mfaEnrollmentBudget.findUnique({ where })).not.toBeNull();
      await prisma.mfaEnrollmentBudget.update({
        where,
        data: { windowStart: new Date(0) },
      });
      expect(await cleanup()).toEqual({ scanned: 1, deleted: 1 });
      expect(await prisma.mfaEnrollmentBudget.findUnique({ where })).toBeNull();
    });
  });
});
