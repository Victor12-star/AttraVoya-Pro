import { describe, expect, it, vi } from 'vitest';

import { createMfaAccountLockCoordinator } from './mfa-account-lock-coordinator.js';

const NOW = new Date('2026-11-11T12:00:00.000Z');
const USER_ID = 'admin-one';
const ROTATION = {
  userId: USER_ID,
  sessionId: 'session-one',
  currentHash: 'a'.repeat(64),
  nextHash: 'b'.repeat(64),
  now: NOW,
};

function fixture() {
  const sequence = [];
  const queryRaw = vi.fn(async (_parts = [''], _userId = '') => {
    if (_parts.join('').includes('clock_timestamp()')) {
      sequence.push('clock');
      return [{ now: NOW }];
    }
    sequence.push('lock');
    return [{ pg_advisory_xact_lock: '' }];
  });
  const updateSessions = vi.fn(async () => {
    sequence.push('sessions');
    return { count: 2 };
  });
  const updateAssurances = vi.fn(async () => {
    sequence.push('assurances');
    return { count: 1 };
  });
  const updateRotation = vi.fn(async () => {
    sequence.push('rotation');
    return { count: 1 };
  });
  const transaction = vi.fn(async (action) => {
    sequence.push('begin');
    const result = await action({
      $queryRaw: queryRaw,
      authSession: { updateMany: updateRotation },
      mfaSessionAssurance: { updateMany: updateAssurances },
    });
    sequence.push('commit');
    return result;
  });
  const coordinator = createMfaAccountLockCoordinator({
    prismaClient: { $transaction: transaction },
  });
  return {
    coordinator,
    transaction,
    queryRaw,
    updateSessions,
    updateAssurances,
    updateRotation,
    sequence,
  };
}

describe('inactive MFA account transaction lock coordinator', () => {
  it('rejects missing transactions and malformed account identity before database work', async () => {
    expect(() => createMfaAccountLockCoordinator({ prismaClient: {} })).toThrow('transactions');
    const { coordinator, transaction } = fixture();
    await expect(coordinator.rotate({ ...ROTATION, userId: '../escape' })).rejects.toThrow(
      'identity',
    );
    await expect(coordinator.revokeAll({ userId: '', now: NOW })).rejects.toThrow('identity');
    expect(transaction).not.toHaveBeenCalled();
  });

  it('exposes the same account lock and transaction to inactive issuance callbacks', async () => {
    const { coordinator, transaction, queryRaw, sequence } = fixture();
    const result = await coordinator.withAccountLock(USER_ID, async (tx) => {
      sequence.push('issue');
      expect(tx.$queryRaw).toBe(queryRaw);
      expect(tx.authSession).toBeDefined();
      return { issued: true };
    });
    expect(result).toEqual({ issued: true });
    expect(transaction).toHaveBeenCalledOnce();
    expect(queryRaw).toHaveBeenCalledOnce();
    expect(queryRaw.mock.calls[0][1]).toBe(USER_ID);
    expect(sequence).toEqual(['begin', 'lock', 'issue', 'commit']);
  });

  it('rejects invalid issuance callbacks before starting a transaction', async () => {
    const { coordinator, transaction } = fixture();
    await expect(coordinator.withAccountLock(USER_ID, /** @type {any} */ (null))).rejects.toThrow(
      'transaction callback',
    );
    await expect(coordinator.withAccountLock('../wrong', async () => true)).rejects.toThrow(
      'identity',
    );
    expect(transaction).not.toHaveBeenCalled();
  });

  it('never runs issuance after lock failure and propagates callback failure', async () => {
    const { coordinator, queryRaw, sequence } = fixture();
    const issue = vi.fn(async () => true);
    queryRaw.mockRejectedValueOnce(new Error('lock unavailable'));
    await expect(coordinator.withAccountLock(USER_ID, issue)).rejects.toThrow('lock unavailable');
    expect(issue).not.toHaveBeenCalled();
    await expect(
      coordinator.withAccountLock(USER_ID, async () => {
        sequence.push('issue');
        throw new Error('transaction write failed');
      }),
    ).rejects.toThrow('transaction write failed');
    expect(sequence).not.toContain('commit');
  });

  it('holds the same parameterized per-user advisory lock through refresh rotation', async () => {
    const { coordinator, transaction, queryRaw, updateRotation, sequence } = fixture();
    await expect(coordinator.rotate(ROTATION)).resolves.toBe(true);
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(queryRaw).toHaveBeenCalledTimes(2);
    const [parts, userId] = queryRaw.mock.calls[0];
    expect(parts?.join('?')).toContain('pg_advisory_xact_lock(hashtextextended(?, 0))::text');
    expect(userId).toBe(USER_ID);
    expect(updateRotation).toHaveBeenCalledTimes(1);
    expect(sequence).toEqual(['begin', 'lock', 'clock', 'rotation', 'commit']);
  });

  it('uses the post-lock time for both ordinary and privileged rotation', async () => {
    const { coordinator, queryRaw, updateRotation } = fixture();
    vi.useFakeTimers();
    try {
      vi.setSystemTime(NOW);
      const later = new Date(NOW.getTime() + 60_000);
      queryRaw.mockImplementation(async (parts = ['']) => {
        if (parts.join('').includes('clock_timestamp()')) return [{ now: later }];
        vi.setSystemTime(later);
        return [{ pg_advisory_xact_lock: '' }];
      });
      for (const rotate of [coordinator.rotate, coordinator.rotateOrdinary]) {
        vi.setSystemTime(NOW);
        expect(await rotate(ROTATION)).toBe(true);
        expect(updateRotation).toHaveBeenLastCalledWith({
          where: expect.objectContaining({ expiresAt: { gt: later } }),
          data: { refreshTokenHash: ROTATION.nextHash, lastUsedAt: later },
        });
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it('rejects malformed database time without attempting either rotation', async () => {
    const { coordinator, queryRaw, updateRotation } = fixture();
    for (const rotate of [coordinator.rotate, coordinator.rotateOrdinary]) {
      queryRaw.mockResolvedValueOnce([{ pg_advisory_xact_lock: '' }]);
      queryRaw.mockResolvedValueOnce([]);
      await expect(rotate(ROTATION)).rejects.toThrow('Invalid PostgreSQL clock result.');
    }
    expect(updateRotation).not.toHaveBeenCalled();
  });

  it('rejects a spent refresh token without treating the lock as authentication', async () => {
    const { coordinator, updateRotation, sequence } = fixture();
    updateRotation.mockResolvedValueOnce({ count: 0 });
    await expect(coordinator.rotate(ROTATION)).resolves.toBe(false);
    expect(updateRotation).toHaveBeenCalledTimes(1);
    expect(sequence).toEqual(['begin', 'lock', 'clock', 'commit']);
  });

  it('acquires the matching lock before revoking sessions and assurances', async () => {
    const { coordinator, queryRaw, updateRotation, updateAssurances, sequence } = fixture();
    updateRotation.mockImplementationOnce(async () => {
      sequence.push('rotation');
      return { count: 2 };
    });
    await expect(coordinator.revokeAll({ userId: USER_ID, now: NOW })).resolves.toEqual({
      revokedSessions: 2,
      revokedAssurances: 1,
    });
    expect(queryRaw.mock.calls[0][1]).toBe(USER_ID);
    expect(updateRotation).toHaveBeenCalledWith({
      where: { userId: USER_ID, revokedAt: null },
      data: { revokedAt: NOW },
    });
    expect(updateAssurances).toHaveBeenCalledWith({
      where: { userId: USER_ID, revokedAt: null },
      data: { revokedAt: NOW },
    });
    expect(sequence).toEqual(['begin', 'lock', 'rotation', 'assurances', 'commit']);
  });

  it('fails closed when database advisory locking is missing or unavailable', async () => {
    const { coordinator, queryRaw, updateRotation } = fixture();
    queryRaw.mockRejectedValueOnce(new Error('database lock unavailable'));
    await expect(coordinator.rotate(ROTATION)).rejects.toThrow('database lock unavailable');
    expect(updateRotation).not.toHaveBeenCalled();

    const unguarded = createMfaAccountLockCoordinator({
      prismaClient: {
        $transaction: (action) => action({ authSession: { updateMany: updateRotation } }),
      },
    });
    await expect(unguarded.rotate(ROTATION)).rejects.toThrow('advisory lock');
    expect(updateRotation).not.toHaveBeenCalled();
  });

  it('propagates a failed revocation without returning successful completion', async () => {
    const { coordinator, updateAssurances } = fixture();
    updateAssurances.mockRejectedValueOnce(new Error('assurance update failed'));
    await expect(coordinator.revokeAll({ userId: USER_ID, now: NOW })).rejects.toThrow(
      'assurance update failed',
    );
  });
});
