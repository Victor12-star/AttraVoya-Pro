import { describe, expect, it, vi } from 'vitest';

import { createPasswordAttemptReservation } from './password-attempt-reservation.js';

function fixture() {
  const now = new Date('2026-12-10T12:00:00Z');
  const budget = {
    findUnique: vi.fn(async () => /** @type {any} */ (null)),
    count: vi.fn(async () => 0),
    update: vi.fn(),
    upsert: vi.fn(),
  };
  const tx = {
    $queryRaw: vi.fn(async (parts) =>
      parts.join('').includes('clock_timestamp()') ? [{ now }] : [],
    ),
    passwordAttemptBudget: budget,
  };
  const prismaClient = { $transaction: async (action) => action(tx) };
  const reserve = createPasswordAttemptReservation({
    prismaClient,
    identityKey: Buffer.alloc(32, 1),
    maxIdentities: 2,
  });
  return { reserve, budget, now, tx };
}

describe('inactive durable password attempt reservation', () => {
  it('creates a protected identity counter after acquiring the database lock', async () => {
    const f = fixture();
    expect(await f.reserve('Admin@example.test')).toBe(true);
    const call = f.budget.upsert.mock.calls[0][0];
    expect(call.create.identityHash).toMatch(/^[a-f0-9]{64}$/);
    expect(call.create).toMatchObject({ windowStart: f.now, attempts: 1 });
    expect(await f.reserve('admin@example.test')).toBe(true);
    expect(f.budget.upsert.mock.calls[1][0].where).toEqual(call.where);
    expect(f.tx.$queryRaw).toHaveBeenCalledTimes(6);
  });

  it('increments an active counter and denies at the limit', async () => {
    const f = fixture();
    f.budget.findUnique.mockResolvedValueOnce({ windowStart: f.now, attempts: 9 });
    expect(await f.reserve('admin@example.test')).toBe(true);
    expect(f.budget.update).toHaveBeenCalledOnce();
    f.budget.findUnique.mockResolvedValueOnce({ windowStart: f.now, attempts: 10 });
    expect(await f.reserve('admin@example.test')).toBe(false);
    expect(f.budget.update).toHaveBeenCalledOnce();
    expect(f.budget.upsert).not.toHaveBeenCalled();
  });

  it('resets an expired fixed window', async () => {
    const f = fixture();
    f.budget.findUnique.mockResolvedValueOnce({
      windowStart: new Date(f.now.getTime() - 15 * 60_000),
      attempts: 10,
    });
    expect(await f.reserve('admin@example.test')).toBe(true);
    expect(f.budget.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ update: { windowStart: f.now, attempts: 1 } }),
    );
  });

  it('denies new identities at capacity without blocking existing counters', async () => {
    const f = fixture();
    f.budget.count.mockResolvedValue(2);
    expect(await f.reserve('new@example.test')).toBe(false);
    expect(f.budget.upsert).not.toHaveBeenCalled();
    f.budget.findUnique.mockResolvedValueOnce({ windowStart: f.now, attempts: 1 });
    expect(await f.reserve('existing@example.test')).toBe(true);
    expect(f.budget.count).toHaveBeenCalledOnce();
    expect(f.budget.update).toHaveBeenCalledOnce();
  });

  it('rejects invalid counts and propagates admission database errors', async () => {
    const f = fixture();
    f.budget.count.mockResolvedValueOnce(-1);
    await expect(f.reserve('new@example.test')).rejects.toThrow(
      'Invalid password attempt identity',
    );
    f.budget.count.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(f.reserve('new@example.test')).rejects.toThrow('database unavailable');
    expect(f.budget.upsert).not.toHaveBeenCalled();
  });

  it('fails closed on database failure or invalid counters', async () => {
    const f = fixture();
    f.budget.findUnique.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(f.reserve('admin@example.test')).rejects.toThrow('database unavailable');
    f.budget.findUnique.mockResolvedValueOnce({ windowStart: f.now, attempts: -1 });
    await expect(f.reserve('admin@example.test')).rejects.toThrow('Invalid password');
    expect(f.budget.upsert).not.toHaveBeenCalled();
  });
});
