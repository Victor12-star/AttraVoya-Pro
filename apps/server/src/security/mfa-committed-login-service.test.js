import { describe, expect, it, vi } from 'vitest';

import { createMfaAccountLockCoordinator } from './mfa-account-lock-coordinator.js';
import { createMfaCommittedLoginService } from './mfa-committed-login-service.js';

function fixture({ enabled = true, decision = 'PASSWORD_ONLY', failCommit = false } = {}) {
  const calls = [];
  let rejectCommit = failCommit;
  const create = vi.fn(async ({ data }) => {
    calls.push('persist');
    return { id: 'session-one', userId: data.userId, expiresAt: data.expiresAt };
  });
  const findUnique = vi.fn(async () => ({ passwordHash: 'verified-hash' }));
  const updateMany = vi.fn(async () => ({ count: 1 }));
  const revokeAssurance = vi.fn(async () => ({ count: 1 }));
  const tx = {
    $queryRaw: vi.fn(),
    authSession: { create, updateMany },
    user: { findUnique },
    mfaSessionAssurance: { updateMany: revokeAssurance },
  };
  const lock = createMfaAccountLockCoordinator({
    prismaClient: {
      async $transaction(action) {
        const result = await action(tx);
        if (rejectCommit) {
          rejectCommit = false;
          throw new Error('commit failed');
        }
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
  return {
    service,
    calls,
    create,
    authenticatePassword,
    issueAccessToken,
    findUnique,
    updateMany,
    revokeAssurance,
  };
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
    const f = fixture({ failCommit: true });
    await expect(f.service.login()).rejects.toThrow('commit failed');
    expect(f.issueAccessToken).not.toHaveBeenCalled();
    const stored = f.create.mock.calls[0][0].data.refreshTokenHash;
    expect(f.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'session-one',
        userId: 'user-one',
        refreshTokenHash: stored,
        revokedAt: null,
      },
      data: { revokedAt: expect.any(Date) },
    });
    expect(f.revokeAssurance).toHaveBeenCalledOnce();
  });

  it('does not revoke another session when the uncertain write rolled back', async () => {
    const f = fixture({ failCommit: true });
    f.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(f.service.login()).rejects.toThrow('commit failed');
    expect(f.revokeAssurance).not.toHaveBeenCalled();
    expect(f.issueAccessToken).not.toHaveBeenCalled();
  });

  it('withholds credentials when uncertain login cleanup fails', async () => {
    const f = fixture({ failCommit: true });
    f.updateMany.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(f.service.login()).rejects.toThrow('database unavailable');
    expect(f.issueAccessToken).not.toHaveBeenCalled();
  });

  it('never signs a privileged password-only attempt', async () => {
    const { service, issueAccessToken, create } = fixture({ decision: 'MFA_REQUIRED' });
    expect(await service.login()).toEqual({ decision: 'DENY' });
    expect(create).not.toHaveBeenCalled();
    expect(issueAccessToken).not.toHaveBeenCalled();
  });
  it('revokes the exact committed session and assurance when signing fails', async () => {
    const f = fixture();
    f.issueAccessToken.mockRejectedValueOnce(new Error('signing failed'));
    await expect(f.service.login()).rejects.toThrow('signing failed');
    const stored = f.create.mock.calls[0][0].data.refreshTokenHash;
    expect(f.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'session-one',
        userId: 'user-one',
        refreshTokenHash: stored,
        revokedAt: null,
      },
      data: { revokedAt: expect.any(Date) },
    });
    expect(f.revokeAssurance).toHaveBeenCalledWith({
      where: { userId: 'user-one', sessionId: 'session-one', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(f.calls).toEqual(['persist', 'commit', 'commit']);
  });

  it('does not revoke assurance when the exact session no longer matches', async () => {
    const f = fixture();
    f.issueAccessToken.mockResolvedValueOnce('');
    f.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(f.service.login()).rejects.toThrow('Access token signing failed.');
    expect(f.updateMany).toHaveBeenCalledOnce();
    expect(f.revokeAssurance).not.toHaveBeenCalled();
  });

  it('propagates cleanup failure without issuing credentials', async () => {
    const f = fixture();
    f.issueAccessToken.mockRejectedValueOnce(new Error('signing failed'));
    f.revokeAssurance.mockRejectedValueOnce(new Error('cleanup failed'));
    await expect(f.service.login()).rejects.toThrow('cleanup failed');
  });
});
