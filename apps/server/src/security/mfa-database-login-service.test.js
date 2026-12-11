import { createHash } from 'node:crypto';

import argon2 from 'argon2';
import { describe, expect, it, vi } from 'vitest';

import { createMfaDatabaseLoginService } from './mfa-database-login-service.js';

async function fixture({ enabled = true, privileged = false } = {}) {
  const calls = [];
  const password = 'fixture-password-for-database-login';
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  const user = {
    id: 'user-one',
    passwordHash,
    status: 'ACTIVE',
    deletedAt: null,
    emailVerifiedAt: new Date(0),
    roles: [{ role: { key: privileged ? 'ADMIN' : 'USER' } }],
  };
  let session;
  const create = vi.fn(async ({ data }) => {
    calls.push('persist');
    session = { ...data, id: 'session-one', revokedAt: null };
    return session;
  });
  const userLookup = vi.fn(async () => user);
  const createChallenge = vi.fn(async () => {
    calls.push('challenge');
  });
  const rootCreateChallenge = vi.fn();
  const tx = {
    $queryRaw: vi.fn(async (parts) =>
      parts.join('').includes('clock_timestamp()') ? [{ now: new Date() }] : [],
    ),
    user: { findUnique: vi.fn(async () => user) },
    authSession: { create, updateMany: vi.fn() },
    mfaChallenge: {
      create: createChallenge,
      count: vi.fn(async () => 0),
      aggregate: vi.fn(async () => ({ _sum: { attempts: 0 } })),
      findUnique: vi.fn(async () => null),
    },
    mfaTotpCredential: {
      findUnique: vi.fn(async () => ({ enabledAt: new Date(0) })),
    },
  };
  const prismaClient = {
    user: { findUnique: userLookup },
    authSession: { findFirst: vi.fn(async () => session) },
    mfaTotpCredential: {
      findUnique: vi.fn(async () => ({ enabledAt: new Date(0) })),
      updateMany: vi.fn(),
    },
    mfaChallenge: { create: rootCreateChallenge, findUnique: vi.fn(), updateMany: vi.fn() },
    async $transaction(action) {
      const result = await action(tx);
      calls.push('commit');
      return result;
    },
  };
  const signAccessToken = vi.fn(async () => {
    calls.push('sign');
    return 'signed-access';
  });
  const admitPassword = vi.fn(async () => true);
  const service = createMfaDatabaseLoginService({
    prismaClient,
    encryptionKey: Buffer.alloc(32),
    signAccessToken,
    admitPassword,
    enabled,
  });
  const credentials = { email: 'user@example.test', password };
  return {
    service,
    admitPassword,
    credentials,
    calls,
    userLookup,
    create,
    signAccessToken,
    createChallenge,
    rootCreateChallenge,
    tx,
    user,
  };
}

describe('inactive database login composition', () => {
  it('verifies a real password and signs only after committing an ordinary session', async () => {
    const f = await fixture();
    expect((await f.service.login({ credentials: f.credentials })).decision).toBe('ISSUED');
    expect(f.calls).toEqual(['persist', 'commit', 'sign']);
    expect(f.signAccessToken).toHaveBeenCalledWith({ sub: 'user-one', sid: 'session-one' });
  });

  it('denies a wrong password without persisting or signing', async () => {
    const f = await fixture();
    const credentials = { ...f.credentials, password: 'wrong-password' };
    expect(await f.service.login({ credentials })).toEqual({ decision: 'DENY' });
    expect(f.create).not.toHaveBeenCalled();
    expect(f.signAccessToken).not.toHaveBeenCalled();
  });

  it('denies a privileged password-only attempt', async () => {
    const f = await fixture({ privileged: true });
    expect(await f.service.login({ credentials: f.credentials })).toEqual({
      decision: 'DENY',
    });
    expect(f.create).not.toHaveBeenCalled();
    expect(f.signAccessToken).not.toHaveBeenCalled();
  });

  it('denies privileged completion after five failed codes across challenges', async () => {
    const f = await fixture({ privileged: true });
    f.tx.mfaChallenge.aggregate.mockResolvedValueOnce({ _sum: { attempts: 5 } });
    const input = {
      credentials: f.credentials,
      challengeToken: 'a'.repeat(43),
      code: '123456',
    };
    expect(await f.service.login(input)).toEqual({ decision: 'DENY' });
    expect(f.tx.mfaChallenge.aggregate).toHaveBeenCalledWith({
      where: {
        userId: 'user-one',
        purpose: 'ADMIN_LOGIN',
        createdAt: { gte: expect.any(Date) },
      },
      _sum: { attempts: true },
    });
    expect(f.tx.mfaChallenge.findUnique).not.toHaveBeenCalled();
    expect(f.create).not.toHaveBeenCalled();
    expect(f.signAccessToken).not.toHaveBeenCalled();
  });

  it('fails closed when the account failed-code total is unavailable', async () => {
    const f = await fixture({ privileged: true });
    f.tx.mfaChallenge.aggregate.mockRejectedValueOnce(new Error('total unavailable'));
    const input = {
      credentials: f.credentials,
      challengeToken: 'a'.repeat(43),
      code: '123456',
    };
    await expect(f.service.login(input)).rejects.toThrow('total unavailable');
    expect(f.create).not.toHaveBeenCalled();
    expect(f.signAccessToken).not.toHaveBeenCalled();
  });

  it('issues a hashed five-minute challenge after privileged password verification', async () => {
    const f = await fixture({ privileged: true });
    const result = await f.service.begin(f.credentials);
    expect(result.decision).toBe('MFA_CHALLENGE');
    if (!('challengeToken' in result)) throw new Error('Expected challenge.');
    const digest = createHash('sha256')
      .update('attravoya:mfa:login:v1:')
      .update(result.challengeToken)
      .digest('hex');
    expect(f.createChallenge).toHaveBeenCalledWith({
      data: {
        userId: 'user-one',
        challengeHash: digest,
        purpose: 'ADMIN_LOGIN',
        expiresAt: new Date(result.expiresAt),
      },
    });
    expect(f.tx.mfaChallenge.count).toHaveBeenCalledWith({
      where: {
        userId: 'user-one',
        purpose: 'ADMIN_LOGIN',
        createdAt: { gte: expect.any(Date) },
      },
    });
    expect(f.calls).toEqual(['challenge', 'commit']);
    expect(f.rootCreateChallenge).not.toHaveBeenCalled();
    expect(f.tx.$queryRaw).toHaveBeenCalled();
    expect(result).not.toHaveProperty('passwordHash');
    expect(result).not.toHaveProperty('userId');
    expect(f.create).not.toHaveBeenCalled();
    expect(f.signAccessToken).not.toHaveBeenCalled();
  });

  it('denies issuance when the account challenge budget is exhausted', async () => {
    const f = await fixture({ privileged: true });
    f.tx.mfaChallenge.count.mockResolvedValueOnce(3);
    expect(await f.service.begin(f.credentials)).toEqual({ decision: 'DENY' });
    expect(f.createChallenge).not.toHaveBeenCalled();
    expect(f.signAccessToken).not.toHaveBeenCalled();
  });

  it('fails closed when the account challenge count is unavailable', async () => {
    const f = await fixture({ privileged: true });
    f.tx.mfaChallenge.count.mockRejectedValueOnce(new Error('count unavailable'));
    await expect(f.service.begin(f.credentials)).rejects.toThrow('count unavailable');
    expect(f.createChallenge).not.toHaveBeenCalled();
  });

  it('denies a changed password snapshot before issuing a challenge', async () => {
    const f = await fixture({ privileged: true });
    f.tx.user.findUnique.mockResolvedValueOnce({
      ...f.user,
      passwordHash: 'changed-hash',
    });
    expect(await f.service.begin(f.credentials)).toEqual({ decision: 'DENY' });
    expect(f.createChallenge).not.toHaveBeenCalled();
    expect(f.signAccessToken).not.toHaveBeenCalled();
  });

  it('returns only an ordinary password decision without creating a challenge', async () => {
    const f = await fixture();
    expect(await f.service.begin(f.credentials)).toEqual({ decision: 'PASSWORD_VERIFIED' });
    expect(f.createChallenge).not.toHaveBeenCalled();
    expect(f.create).not.toHaveBeenCalled();
    expect(f.signAccessToken).not.toHaveBeenCalled();
  });

  it('denies challenge issuance after an incorrect password', async () => {
    const f = await fixture({ privileged: true });
    const credentials = { ...f.credentials, password: 'wrong-password' };
    expect(await f.service.begin(credentials)).toEqual({ decision: 'DENY' });
    expect(f.createChallenge).not.toHaveBeenCalled();
    expect(f.signAccessToken).not.toHaveBeenCalled();
  });

  it('denies both login paths before lookup when admission is refused', async () => {
    const f = await fixture();
    f.admitPassword.mockResolvedValue(false);
    const request = { raw: { socket: { remoteAddress: '192.0.2.1' } } };
    expect(await f.service.begin(f.credentials, request)).toEqual({ decision: 'DENY' });
    expect(await f.service.login({ credentials: f.credentials }, request)).toEqual({
      decision: 'DENY',
    });
    expect(f.admitPassword).toHaveBeenCalledTimes(2);
    expect(f.admitPassword).toHaveBeenCalledWith({ request, email: f.credentials.email });
    expect(f.userLookup).not.toHaveBeenCalled();
    expect(f.createChallenge).not.toHaveBeenCalled();
    expect(f.create).not.toHaveBeenCalled();
    expect(f.signAccessToken).not.toHaveBeenCalled();
  });

  it('fails closed on admission errors without reaching password verification', async () => {
    const f = await fixture();
    f.admitPassword.mockRejectedValue(new Error('Authentication admission unavailable.'));
    await expect(f.service.login({ credentials: f.credentials })).rejects.toThrow(
      'Authentication admission unavailable.',
    );
    expect(f.userLookup).not.toHaveBeenCalled();
    expect(f.signAccessToken).not.toHaveBeenCalled();
  });

  it('requires explicit admission for enabled database login', () => {
    expect(() =>
      createMfaDatabaseLoginService({
        prismaClient: { user: { findUnique: vi.fn() } },
        encryptionKey: Buffer.alloc(32),
        signAccessToken: vi.fn(),
        enabled: true,
      }),
    ).toThrow('Enabled login requires coordinated password admission.');
  });

  it('does not access the database when disabled', async () => {
    const f = await fixture({ enabled: false });
    expect(await f.service.login({ credentials: f.credentials })).toEqual({
      decision: 'DENY',
    });
    expect(await f.service.begin(f.credentials)).toEqual({ decision: 'DENY' });
    expect(f.admitPassword).not.toHaveBeenCalled();
    expect(f.userLookup).not.toHaveBeenCalled();
    expect(f.createChallenge).not.toHaveBeenCalled();
    expect(f.signAccessToken).not.toHaveBeenCalled();
  });
});
