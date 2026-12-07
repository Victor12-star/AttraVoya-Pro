import { describe, expect, it, vi } from 'vitest';

const { rootFindUnique } = vi.hoisted(() => ({
  rootFindUnique: vi.fn(),
}));

vi.mock('@attravoya/database', () => ({
  prisma: {
    user: { findUnique: rootFindUnique },
  },
}));

import { authRepository } from './auth.repository.js';

const USER_ID = 'admin-one';
const VERIFIED_AT = new Date('2026-09-01T00:00:00.000Z');

function user() {
  return {
    id: USER_ID,
    email: 'admin@example.test',
    status: 'ACTIVE',
    emailVerifiedAt: VERIFIED_AT,
    deletedAt: null,
    roles: [{ role: { key: 'SUPER_ADMIN', permissions: [] } }],
  };
}

describe('transaction-aware authorization repository', () => {
  it('reads current roles through the supplied account-lock transaction only', async () => {
    rootFindUnique.mockClear();
    const tx = { user: { findUnique: vi.fn(async () => user()) } };
    expect(await authRepository.findAuthorizationContextByUserId(USER_ID, tx)).toMatchObject({
      id: USER_ID,
      roles: ['SUPER_ADMIN'],
      status: 'ACTIVE',
    });
    expect(tx.user.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: USER_ID } }),
    );
    expect(rootFindUnique).not.toHaveBeenCalled();
  });

  it('refuses an invalid transaction rather than reading a separate connection', async () => {
    rootFindUnique.mockClear();
    await expect(authRepository.findAuthorizationContextByUserId(USER_ID, {})).rejects.toThrow(
      'database transaction',
    );
    expect(rootFindUnique).not.toHaveBeenCalled();
  });

  it('preserves the existing root-client lookup for ordinary authentication', async () => {
    rootFindUnique.mockReset().mockResolvedValueOnce(user());
    expect(await authRepository.findAuthorizationContextByUserId(USER_ID)).toMatchObject({
      id: USER_ID,
      roles: ['SUPER_ADMIN'],
    });
    expect(rootFindUnique).toHaveBeenCalledOnce();
  });
});
