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
  const tx = {
    $queryRaw: vi.fn(),
    user: { findUnique: vi.fn(async () => user) },
    authSession: { create, updateMany: vi.fn() },
    mfaTotpCredential: {
      findUnique: vi.fn(async () => ({ enabledAt: new Date(0) })),
    },
  };
  const prismaClient = {
    user: { findUnique: userLookup },
    authSession: { findFirst: vi.fn(async () => session) },
    mfaTotpCredential: { findUnique: vi.fn(), updateMany: vi.fn() },
    mfaChallenge: { create: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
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
  const service = createMfaDatabaseLoginService({
    prismaClient,
    encryptionKey: Buffer.alloc(32),
    signAccessToken,
    enabled,
  });
  const credentials = { email: 'user@example.test', password };
  return { service, credentials, calls, userLookup, create, signAccessToken };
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

  it('does not access the database when disabled', async () => {
    const f = await fixture({ enabled: false });
    expect(await f.service.login({ credentials: f.credentials })).toEqual({
      decision: 'DENY',
    });
    expect(f.userLookup).not.toHaveBeenCalled();
    expect(f.signAccessToken).not.toHaveBeenCalled();
  });
});
