import { createHash } from 'node:crypto';

import { describe, expect, it, vi } from 'vitest';

import { createPasswordResetService } from './password-reset-service.js';

function fixture() {
  const request = {};
  const token = 'a'.repeat(64);
  const admitRequest = vi.fn(async () => true);
  const admitSubmission = vi.fn(async () => true);
  const issueReset = vi.fn(
    async () =>
      /** @type {{email: string, resetToken: string} | null} */ ({
        email: 'trusted@example.test',
        resetToken: token,
      }),
  );
  const deliverReset = vi.fn(async () => {});
  const hashPassword = vi.fn(async () => 'fixture-hash');
  const resetPassword = vi.fn(async () => ({ id: 'user-one' }));
  const service = createPasswordResetService({
    admitRequest,
    admitSubmission,
    issueReset,
    deliverReset,
    hashPassword,
    resetPassword,
  });
  const input = { request, email: 'user@example.test' };
  const submission = { request, token, password: 'StrongFixturePassword123!' };
  return {
    service,
    input,
    submission,
    admitRequest,
    admitSubmission,
    issueReset,
    deliverReset,
    hashPassword,
    resetPassword,
    token,
  };
}

describe('inactive distributed reset service', () => {
  it('uses the verified recipient and returns no reset token or address', async () => {
    const f = fixture();
    const result = await f.service.requestReset(f.input);
    expect(f.deliverReset).toHaveBeenCalledWith({
      email: 'trusted@example.test',
      token: f.token,
    });
    expect(Object.keys(result)).toEqual(['message']);
    expect(JSON.stringify(result)).not.toContain(f.token);
    expect(f.admitRequest.mock.invocationCallOrder[0]).toBeLessThan(
      f.issueReset.mock.invocationCallOrder[0],
    );
  });

  it('returns an identical response for denied, unknown and failed delivery requests', async () => {
    const f = fixture();
    const result = await f.service.requestReset(f.input);
    f.admitRequest.mockResolvedValueOnce(false);
    expect(await f.service.requestReset(f.input)).toEqual(result);
    expect(f.issueReset).toHaveBeenCalledOnce();
    f.issueReset.mockResolvedValueOnce(null);
    expect(await f.service.requestReset(f.input)).toEqual(result);
    expect(f.deliverReset).toHaveBeenCalledOnce();
    f.deliverReset.mockRejectedValueOnce(new Error('private provider details'));
    expect(await f.service.requestReset(f.input)).toEqual(result);
    f.admitRequest.mockRejectedValueOnce(new Error('database unavailable'));
    expect(await f.service.requestReset(f.input)).toEqual(result);
  });

  it('denies submissions before expensive hashing when source admission fails', async () => {
    const f = fixture();
    f.admitSubmission.mockResolvedValueOnce(false);
    expect(await f.service.submitReset(f.submission)).toBe(false);
    expect(f.hashPassword).not.toHaveBeenCalled();
    expect(f.resetPassword).not.toHaveBeenCalled();
    f.admitSubmission.mockRejectedValueOnce(new Error('database unavailable'));
    expect(await f.service.submitReset(f.submission)).toBe(false);
    expect(f.hashPassword).not.toHaveBeenCalled();
  });

  it('passes only hashed reset material to the mutation boundary', async () => {
    const f = fixture();
    expect(await f.service.submitReset(f.submission)).toBe(true);
    expect(f.resetPassword).toHaveBeenCalledWith({
      tokenHash: createHash('sha256').update(f.token).digest('hex'),
      passwordHash: 'fixture-hash',
    });
  });
});
