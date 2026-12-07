import { describe, expect, it, vi } from 'vitest';

import { createMfaSessionPersistence } from './mfa-session-persistence.js';

const NOW = new Date('2026-12-07T12:00:00Z');
const EXPIRY = new Date('2027-01-06T12:00:00Z');

function fixture() {
  const session = { id: 'session-one', userId: 'admin-one', expiresAt: EXPIRY };
  const tx = {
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
  return { session, tx, input, persistence: createMfaSessionPersistence() };
}

describe('inactive MFA session persistence', () => {
  it('creates a session and bound assurance through the supplied transaction', async () => {
    const { session, tx, input, persistence } = fixture();
    expect(await persistence.persist(input)).toEqual(session);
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
    const { session, tx, input, persistence } = fixture();
    expect(await persistence.persist({ ...input, assurance: 'PASSWORD_ONLY' })).toEqual(session);
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });

  it('throws when assurance insertion fails so the caller can roll back', async () => {
    const { tx, input, persistence } = fixture();
    tx.$executeRaw.mockResolvedValueOnce(0);
    await expect(persistence.persist(input)).rejects.toThrow('assurance persistence failed');
  });

  it('propagates database failures without returning a session', async () => {
    const { tx, input, persistence } = fixture();
    tx.authSession.create.mockRejectedValueOnce(new Error('session database unavailable'));
    await expect(persistence.persist(input)).rejects.toThrow('session database unavailable');
    expect(tx.$executeRaw).not.toHaveBeenCalled();
    tx.$executeRaw.mockRejectedValueOnce(new Error('assurance database unavailable'));
    await expect(persistence.persist(input)).rejects.toThrow('assurance database unavailable');
  });

  it('rejects missing transactions and root database clients before writes', async () => {
    const { tx, input, persistence } = fixture();
    await expect(persistence.persist({ ...input, tx: {} })).rejects.toThrow('transaction');
    await expect(
      persistence.persist({ ...input, tx: { ...tx, $transaction: vi.fn() } }),
    ).rejects.toThrow('transaction');
    expect(tx.authSession.create).not.toHaveBeenCalled();
  });

  it('rejects an invalid assurance type or expired session before writes', async () => {
    const { tx, input, persistence } = fixture();
    await expect(persistence.persist({ ...input, assurance: 'UNKNOWN' })).rejects.toThrow(
      'Invalid server-issued',
    );
    await expect(persistence.persist({ ...input, expiresAt: NOW })).rejects.toThrow(
      'Invalid server-issued',
    );
    expect(tx.authSession.create).not.toHaveBeenCalled();
  });

  it('refuses assurance for a session returned with a different owner', async () => {
    const { session, tx, input, persistence } = fixture();
    tx.authSession.create.mockResolvedValueOnce({ ...session, userId: 'different-user' });
    await expect(persistence.persist(input)).rejects.toThrow('Invalid persisted');
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });
});
