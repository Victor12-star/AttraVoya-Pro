import { describe, expect, it, vi } from 'vitest';

import { createCoordinatedPasswordMutation } from './password-mutation-coordinator.js';

function fixture() {
  const findUnique = vi.fn(async () => ({ userId: 'user-one' }));
  const tx = {
    $queryRaw: vi.fn(async () => [{ now: new Date() }]),
    user: {
      findUnique: vi.fn(async () => ({
        id: 'user-one',
        email: 'user@example.test',
        status: 'ACTIVE',
        deletedAt: null,
      })),
      updateMany: vi.fn(async () => ({ count: 0 })),
    },
    passwordResetToken: { updateMany: vi.fn(async () => ({ count: 0 })) },
  };
  const transaction = vi.fn(async (action) => action(tx));
  const mutation = createCoordinatedPasswordMutation({
    prismaClient: { passwordResetToken: { findUnique }, $transaction: transaction },
  });
  return { mutation, findUnique, transaction, tx };
}

describe('inactive coordinated password mutation', () => {
  it('rejects invalid hashes before opening a transaction', async () => {
    const f = fixture();
    expect(
      await f.mutation.change({ userId: 'user-one', expectedHash: 'old', passwordHash: 'old' }),
    ).toBe(false);
    expect(await f.mutation.reset({ tokenHash: 'invalid', passwordHash: 'new' })).toBeNull();
    expect(f.findUnique).not.toHaveBeenCalled();
    expect(f.transaction).not.toHaveBeenCalled();
  });

  it('does not perform invalidation when the expected password is stale', async () => {
    const f = fixture();
    expect(
      await f.mutation.change({ userId: 'user-one', expectedHash: 'old', passwordHash: 'new' }),
    ).toBe(false);
    expect(f.tx.user.updateMany).toHaveBeenCalledOnce();
    expect(f.tx.passwordResetToken.updateMany).not.toHaveBeenCalled();
  });

  it('rechecks token usability inside the account transaction', async () => {
    const f = fixture();
    const tokenHash = 'a'.repeat(64);
    expect(await f.mutation.reset({ tokenHash, passwordHash: 'new' })).toBeNull();
    expect(f.tx.passwordResetToken.updateMany).toHaveBeenCalledWith({
      where: {
        tokenHash,
        userId: 'user-one',
        usedAt: null,
        expiresAt: { gt: expect.any(Date) },
      },
      data: { usedAt: expect.any(Date) },
    });
    expect(f.tx.user.updateMany).not.toHaveBeenCalled();
  });
});
