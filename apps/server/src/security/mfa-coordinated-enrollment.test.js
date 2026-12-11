import { describe, expect, it, vi } from 'vitest';

import { createCoordinatedMfaEnrollment } from './mfa-coordinated-enrollment.js';

function fixture() {
  const account = {
    id: 'user-one',
    email: 'admin@example.test',
    passwordHash: 'stored-hash',
    status: 'ACTIVE',
    deletedAt: null,
    emailVerifiedAt: new Date(0),
    roles: [{ role: { key: 'ADMIN' } }],
  };
  const findUnique = vi.fn(async () => account);
  const findFirst = vi.fn(async () => /** @type {{id: string} | null} */ ({ id: 'session-one' }));
  const tx = {
    $queryRaw: vi.fn(async () => [{ now: new Date() }]),
    user: { findUnique },
    authSession: { findFirst },
    mfaEnrollmentBudget: {
      findUnique: vi.fn(async () => null),
      upsert: vi.fn(async () => ({})),
    },
  };
  const transaction = vi.fn(async (action) => action(tx));
  const verifyHash = vi.fn(async () => false);
  const service = createCoordinatedMfaEnrollment({
    prismaClient: {
      user: { findUnique },
      authSession: { findFirst },
      $transaction: transaction,
    },
    encryptionKey: Buffer.alloc(32, 7),
    verifyHash,
  });
  const input = { userId: 'user-one', sessionId: 'session-one', password: 'fixture-password' };
  return { service, account, findUnique, findFirst, transaction, verifyHash, input, tx };
}

describe('inactive coordinated MFA enrollment', () => {
  it('rejects invalid session identifiers before database work', async () => {
    const f = fixture();
    await expect(f.service.prepare({ ...f.input, sessionId: '' })).rejects.toThrow(
      'MFA enrollment is unavailable.',
    );
    expect(f.findUnique).not.toHaveBeenCalled();
    expect(f.transaction).not.toHaveBeenCalled();
  });

  it('rejects a missing session before expensive password verification', async () => {
    const f = fixture();
    f.findFirst.mockResolvedValueOnce(null);
    await expect(f.service.prepare(f.input)).rejects.toThrow('MFA enrollment is unavailable.');
    expect(f.verifyHash).not.toHaveBeenCalled();
    expect(f.transaction).toHaveBeenCalledOnce();
  });

  it('commits admission before rejecting a wrong password', async () => {
    const f = fixture();
    await expect(f.service.prepare(f.input)).rejects.toThrow('MFA enrollment is unavailable.');
    expect(f.verifyHash).toHaveBeenCalledWith('stored-hash', f.input.password);
    expect(f.tx.mfaEnrollmentBudget.upsert).toHaveBeenCalledOnce();
    expect(f.transaction).toHaveBeenCalledOnce();
  });
  it('does not verify a password when durable admission fails', async () => {
    const f = fixture();
    f.tx.mfaEnrollmentBudget.upsert.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(f.service.prepare(f.input)).rejects.toThrow('database unavailable');
    expect(f.verifyHash).not.toHaveBeenCalled();
  });
});
