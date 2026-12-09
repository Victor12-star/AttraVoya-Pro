import { createHash } from 'node:crypto';

import { describe, expect, it, vi } from 'vitest';

import { createMfaDatabaseRefreshService } from './mfa-database-refresh-service.js';

const TOKEN = 'a'.repeat(64);
const HASH = createHash('sha256').update(TOKEN).digest('hex');

function fixture(enabled = true) {
  const calls = [];
  const session = {
    id: 'session-one',
    userId: 'user-one',
    refreshTokenHash: HASH,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
  };
  const findUnique = vi.fn(async () => session);
  const updateMany = vi.fn(async () => {
    calls.push('rotate');
    return { count: 1 };
  });
  const tx = {
    $queryRaw: vi.fn(async (parts) =>
      parts.join('').includes('clock_timestamp()') ? [{ now: new Date() }] : [],
    ),
    authSession: { updateMany },
    mfaSessionAssurance: { updateMany: vi.fn(async () => ({ count: 1 })) },
  };
  const prismaClient = {
    user: {
      findUnique: vi.fn(async () => ({
        id: 'user-one',
        status: 'ACTIVE',
        deletedAt: null,
        emailVerifiedAt: new Date(0),
        roles: [{ role: { key: 'USER' } }],
      })),
    },
    authSession: { findUnique, findFirst: vi.fn(async () => session) },
    mfaTotpCredential: { findUnique: vi.fn(), updateMany: vi.fn() },
    mfaSessionAssurance: { findFirst: vi.fn() },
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
  const service = createMfaDatabaseRefreshService({ prismaClient, signAccessToken, enabled });
  return { service, calls, findUnique, updateMany, signAccessToken, tx };
}

describe('inactive database refresh composition', () => {
  it('uses the supplied database and commits before session-bound signing', async () => {
    const f = fixture();
    expect((await f.service.refresh(TOKEN)).decision).toBe('ISSUED');
    expect(f.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { refreshTokenHash: HASH } }),
    );
    expect(f.tx.$queryRaw).toHaveBeenCalled();
    expect(f.calls).toEqual(['rotate', 'commit', 'sign']);
    expect(f.signAccessToken).toHaveBeenCalledWith({ sub: 'user-one', sid: 'session-one' });
  });

  it('never signs a rejected atomic rotation', async () => {
    const f = fixture();
    f.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await f.service.refresh(TOKEN)).toEqual({ decision: 'DENY' });
    expect(f.signAccessToken).not.toHaveBeenCalled();
  });

  it('does not access sessions when disabled', async () => {
    const f = fixture(false);
    expect(await f.service.refresh(TOKEN)).toEqual({ decision: 'DENY' });
    expect(f.findUnique).not.toHaveBeenCalled();
  });
  it('revokes only the failed rotation and its assurance after signing failure', async () => {
    const f = fixture();
    f.signAccessToken.mockRejectedValueOnce(new Error('signing failed'));
    await expect(f.service.refresh(TOKEN)).rejects.toThrow('signing failed');
    expect(f.updateMany).toHaveBeenCalledTimes(2);
    expect(f.updateMany).toHaveBeenLastCalledWith({
      where: {
        id: 'session-one',
        userId: 'user-one',
        refreshTokenHash: expect.stringMatching(/^[a-f0-9]{64}$/),
        revokedAt: null,
      },
      data: { revokedAt: expect.any(Date) },
    });
    expect(f.tx.mfaSessionAssurance.updateMany).toHaveBeenCalledWith({
      where: { sessionId: 'session-one', userId: 'user-one', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });
});
