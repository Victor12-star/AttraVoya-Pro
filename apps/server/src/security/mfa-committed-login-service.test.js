import { describe, expect, it, vi } from 'vitest';

import { createMfaAccountLockCoordinator } from './mfa-account-lock-coordinator.js';
import { createMfaCommittedLoginService } from './mfa-committed-login-service.js';

function fixture({ enabled = true, decision = 'PASSWORD_ONLY', failCommit = false } = {}) {
  const calls = [];
  const create = vi.fn(async ({ data }) => {
    calls.push('persist');
    return { id: 'session-one', userId: data.userId, expiresAt: data.expiresAt };
  });
  const findUnique = vi.fn(async () => ({ passwordHash: 'verified-hash' }));
  const tx = { $queryRaw: vi.fn(), authSession: { create }, user: { findUnique } };
  const lock = createMfaAccountLockCoordinator({
    prismaClient: {
      async $transaction(action) {
        const result = await action(tx);
        if (failCommit) throw new Error('commit failed');
        calls.push('commit');
        return result;
      },
    },
  });
  const authenticatePassword = vi.fn(async () => ({
    userId: 'user-one',
    passwordHash: 'verified-hash',
  }));
  const issueAccessToken = vi.fn(async () => {
    calls.push('sign');
    return 'signed-access';
  });
  const service = createMfaCommittedLoginService({
    enabled,
    authenticatePassword,
    sessionPolicy: { evaluate: async () => ({ decision }) },
    withAccountLock: lock.withAccountLock,
    completeMfaChallenge: async () => false,
    issueAccessToken,
  });
  return { service, calls, create, authenticatePassword, issueAccessToken, findUnique };
}

describe('inactive committed login service', () => {
  it('returns no credentials when disabled', async () => {
    const { service, authenticatePassword, issueAccessToken } = fixture({ enabled: false });
    expect(await service.login()).toEqual({ decision: 'DENY' });
    expect(authenticatePassword).not.toHaveBeenCalled();
    expect(issueAccessToken).not.toHaveBeenCalled();
  });

  it('signs only after commit and stores only a hashed refresh credential', async () => {
    const { service, calls, create } = fixture();
    const result = await service.login();
    expect(result.decision).toBe('ISSUED');
    expect(calls).toEqual(['persist', 'commit', 'sign']);
    const stored = create.mock.calls[0][0].data.refreshTokenHash;
    expect(stored).toMatch(/^[a-f0-9]{64}$/);
    if (!('refreshToken' in result)) throw new Error('Expected issued credentials.');
    expect(stored).not.toBe(result.refreshToken);
  });

  it('denies issuance when the verified password hash has changed', async () => {
    const { service, findUnique, create, issueAccessToken } = fixture();
    findUnique.mockResolvedValueOnce({ passwordHash: 'changed-hash' });
    expect(await service.login()).toEqual({ decision: 'DENY' });
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: 'user-one' },
      select: { passwordHash: true },
    });
    expect(create).not.toHaveBeenCalled();
    expect(issueAccessToken).not.toHaveBeenCalled();
  });

  it('denies authentication without a trusted password hash snapshot', async () => {
    const { service, authenticatePassword, findUnique } = fixture();
    authenticatePassword.mockResolvedValueOnce({ userId: 'user-one', passwordHash: '' });
    expect(await service.login()).toEqual({ decision: 'DENY' });
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('never signs after transaction failure', async () => {
    const { service, issueAccessToken } = fixture({ failCommit: true });
    await expect(service.login()).rejects.toThrow('commit failed');
    expect(issueAccessToken).not.toHaveBeenCalled();
  });

  it('never signs a privileged password-only attempt', async () => {
    const { service, issueAccessToken, create } = fixture({ decision: 'MFA_REQUIRED' });
    expect(await service.login()).toEqual({ decision: 'DENY' });
    expect(create).not.toHaveBeenCalled();
    expect(issueAccessToken).not.toHaveBeenCalled();
  });
});
