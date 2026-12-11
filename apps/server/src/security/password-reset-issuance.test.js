import { createHash } from 'node:crypto';

import { describe, expect, it, vi } from 'vitest';

import { createCoordinatedPasswordResetIssuance } from './password-reset-issuance.js';

function fixture() {
  const account = {
    id: 'user-one',
    email: 'user@example.test',
    passwordHash: 'stored-hash',
    status: 'ACTIVE',
    deletedAt: null,
    emailVerifiedAt: new Date(0),
  };
  const now = new Date();
  const tx = {
    $queryRaw: vi.fn(async () => [{ now }]),
    user: { findUnique: vi.fn(async () => account) },
    passwordResetToken: {
      updateMany: vi.fn(async () => ({ count: 1 })),
      create: vi.fn(async () => ({})),
    },
  };
  const transaction = vi.fn(async (action) => action(tx));
  const findUnique = vi.fn(async () => /** @type {typeof account | null} */ (account));
  const issue = createCoordinatedPasswordResetIssuance({
    prismaClient: { user: { findUnique }, $transaction: transaction },
  });
  return { issue, tx, transaction, account, now, findUnique };
}

describe('inactive coordinated password reset issuance', () => {
  it('does not open a transaction for invalid or unknown identities', async () => {
    const f = fixture();
    expect(await f.issue('   ')).toBeNull();
    expect(f.findUnique).not.toHaveBeenCalled();
    f.findUnique.mockResolvedValueOnce(null);
    expect(await f.issue('unknown@example.test')).toBeNull();
    expect(f.transaction).not.toHaveBeenCalled();
  });

  it('rejects a stale password snapshot before invalidating existing tokens', async () => {
    const f = fixture();
    f.tx.user.findUnique.mockResolvedValueOnce({ ...f.account, passwordHash: 'new-hash' });
    expect(await f.issue(f.account.email)).toBeNull();
    expect(f.tx.passwordResetToken.updateMany).not.toHaveBeenCalled();
    expect(f.tx.passwordResetToken.create).not.toHaveBeenCalled();
  });

  it('stores only a token hash and uses the database clock for expiry', async () => {
    const f = fixture();
    const result = await f.issue(' USER@example.test ');
    if (!result) throw new Error('Expected reset issuance.');
    expect(result.email).toBe(f.account.email);
    expect(result.resetToken).toMatch(/^[A-Za-z0-9_-]{64}$/);
    const tokenHash = createHash('sha256').update(result.resetToken).digest('hex');
    expect(f.tx.passwordResetToken.updateMany).toHaveBeenCalledWith({
      where: { userId: f.account.id, usedAt: null },
      data: { usedAt: f.now },
    });
    expect(f.tx.passwordResetToken.create).toHaveBeenCalledWith({
      data: {
        userId: f.account.id,
        tokenHash,
        expiresAt: new Date(f.now.getTime() + 3_600_000),
      },
    });
    expect(result.expiresAt).toEqual(new Date(f.now.getTime() + 3_600_000));
  });

  it('does not release a token when the transaction fails to commit', async () => {
    const f = fixture();
    f.transaction.mockImplementationOnce(async (action) => {
      await action(f.tx);
      throw new Error('transaction failed');
    });
    await expect(f.issue(f.account.email)).rejects.toThrow('transaction failed');
  });
});
