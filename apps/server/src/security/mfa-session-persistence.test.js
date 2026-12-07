import { describe, expect, it, vi } from 'vitest';

import { createMfaAccountLockCoordinator } from './mfa-account-lock-coordinator.js';
import { createMfaSessionPersistence } from './mfa-session-persistence.js';

const NOW = new Date('2026-12-07T12:00:00Z');
const EXPIRY = new Date('2027-01-06T12:00:00Z');

function fixture() {
  const session = { id: 'session-one', userId: 'admin-one', expiresAt: EXPIRY };
  const tx = {
    $queryRaw: vi.fn(async () => []),
    authSession: { create: vi.fn(async () => session) },
    $executeRaw: vi.fn(async () => 1),
    mfaSessionAssurance: { updateMany: vi.fn() },
  };
  const input = {
    userId: session.userId,
    assurance: 'MFA_VERIFIED',
    refreshTokenHash: 'a'.repeat(64),
    expiresAt: EXPIRY,
    now: NOW,
    tx,
  };
  const persistence = createMfaSessionPersistence();
  const lock = createMfaAccountLockCoordinator({
    prismaClient: { $transaction: (action) => action(tx) },
  });
  const persist = (value = input) => {
    return lock.withAccountLock(input.userId, () => persistence.persist(value));
  };
  return { session, tx, input, persistence, persist };
}

describe('inactive MFA session persistence', () => {
  it('creates a session and bound assurance through the supplied transaction', async () => {
    const { session, tx, input, persist } = fixture();
    expect(await persist(input)).toEqual(session);
    expect(tx.authSession.create).toHaveBeenCalledWith({
      data: {
        userId: input.userId,
        refreshTokenHash: input.refreshTokenHash,
        expiresAt: EXPIRY,
      },
      select: { id: true, userId: true, expiresAt: true },
    });
    expect(tx.$executeRaw).toHaveBeenCalledOnce();
    expect(tx.$executeRaw).toHaveBeenCalledWith(
      expect.anything(),
      session.id,
      session.userId,
      NOW,
      new Date('2026-12-08T00:00:00Z'),
      NOW,
      session.id,
      session.userId,
      new Date('2026-12-08T00:00:00Z'),
      NOW,
    );
  });

  it('does not create assurance for password-only sessions', async () => {
    const { session, tx, input, persist } = fixture();
    expect(await persist({ ...input, assurance: 'PASSWORD_ONLY' })).toEqual(session);
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });

  it('throws when assurance insertion fails so the caller can roll back', async () => {
    const { tx, input, persist } = fixture();
    tx.$executeRaw.mockResolvedValueOnce(0);
    await expect(persist(input)).rejects.toThrow('assurance persistence failed');
  });

  it('propagates database failures without returning a session', async () => {
    const { tx, input, persist } = fixture();
    tx.authSession.create.mockRejectedValueOnce(new Error('session database unavailable'));
    await expect(persist(input)).rejects.toThrow('session database unavailable');
    expect(tx.$executeRaw).not.toHaveBeenCalled();
    tx.$executeRaw.mockRejectedValueOnce(new Error('assurance database unavailable'));
    await expect(persist(input)).rejects.toThrow('assurance database unavailable');
  });

  it('rejects missing transactions and root database clients before writes', async () => {
    const { tx, input, persistence } = fixture();
    await expect(persistence.persist(input)).rejects.toThrow('transaction');
    await expect(persistence.persist({ ...input, tx: {} })).rejects.toThrow('transaction');
    await expect(
      persistence.persist({ ...input, tx: { ...tx, $transaction: vi.fn() } }),
    ).rejects.toThrow('transaction');
    expect(tx.authSession.create).not.toHaveBeenCalled();
  });

  it('rejects an invalid assurance type or expired session before writes', async () => {
    const { tx, input, persist } = fixture();
    const invalidAssurance = { ...input, assurance: 'UNKNOWN' };
    const expiredSession = { ...input, expiresAt: NOW };
    await expect(persist(invalidAssurance)).rejects.toThrow('Invalid server-issued');
    await expect(persist(expiredSession)).rejects.toThrow('Invalid server-issued');
    expect(tx.authSession.create).not.toHaveBeenCalled();
  });

  it('refuses assurance for a session returned with a different owner', async () => {
    const { session, tx, input, persist } = fixture();
    tx.authSession.create.mockResolvedValueOnce({ ...session, userId: 'different-user' });
    await expect(persist(input)).rejects.toThrow('Invalid persisted');
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });
});
