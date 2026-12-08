import { describe, expect, it, vi } from 'vitest';

import { createMfaAccessSessionRepository } from './mfa-access-session-repository.js';

const now = 1_800_000_000_000;
const input = { userId: 'admin-one', sessionId: 'session-one', now };
const active = {
  id: input.sessionId,
  userId: input.userId,
  revokedAt: null,
  expiresAt: new Date(now + 60_000),
};

function fixture() {
  const findFirst = vi.fn(async () => active);
  const repository = createMfaAccessSessionRepository({
    prismaClient: { authSession: { findFirst } },
  });
  return { repository, findFirst };
}

describe('inactive database-backed access session validation', () => {
  it('requires an active, verified account and a matching current session', async () => {
    const { repository, findFirst } = fixture();
    expect(await repository.isActive(input)).toBe(true);
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: input.sessionId,
        userId: input.userId,
        revokedAt: null,
        expiresAt: { gt: new Date(now) },
        user: {
          is: {
            status: 'ACTIVE',
            deletedAt: null,
            emailVerifiedAt: { not: null, lte: new Date(now) },
          },
        },
      },
      select: { id: true, userId: true, revokedAt: true, expiresAt: true },
    });
  });

  it('rejects invalid identities before querying persistence', async () => {
    const { repository, findFirst } = fixture();
    expect(await repository.isActive({ ...input, sessionId: '../other' })).toBe(false);
    expect(await repository.isActive({ ...input, userId: '' })).toBe(false);
    expect(await repository.isActive({ ...input, now: NaN })).toBe(false);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('denies absent, mismatched, expired and revoked records', async () => {
    const { repository, findFirst } = fixture();
    for (const result of [
      null,
      { ...active, id: 'other-session' },
      { ...active, userId: 'other-user' },
      { ...active, revokedAt: new Date(now) },
      { ...active, expiresAt: new Date(now) },
      { ...active, expiresAt: new Date(NaN) },
    ]) {
      findFirst.mockResolvedValueOnce(/** @type {any} */ (result));
      expect(await repository.isActive(input)).toBe(false);
    }
  });

  it('propagates database failures without granting access', async () => {
    const { repository, findFirst } = fixture();
    findFirst.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(repository.isActive(input)).rejects.toThrow('database unavailable');
  });
});
