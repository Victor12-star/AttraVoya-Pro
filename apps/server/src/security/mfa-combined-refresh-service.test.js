import { createHash } from 'node:crypto';

import { describe, expect, it, vi } from 'vitest';

import { createMfaCombinedRefreshService } from './mfa-combined-refresh-service.js';

const TOKEN = 'a'.repeat(64);
const HASH = createHash('sha256').update(TOKEN).digest('hex');

function fixture(decision = 'PASSWORD_ONLY', enabled = true) {
  const calls = [];
  const findSession = vi.fn(async () => ({
    id: 'session-one',
    userId: 'user-one',
    refreshTokenHash: HASH,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
  }));
  const evaluate = vi.fn(async () => ({ decision }));
  const rotateOrdinary = vi.fn(async () => {
    calls.push('ordinary-commit');
    return true;
  });
  const rotatePrivileged = vi.fn(async () => {
    calls.push('privileged-commit');
    return true;
  });
  const requirePrivilegedAssurance = vi.fn(async () => {
    calls.push('assurance');
  });
  const issueAccessToken = vi.fn(async () => {
    calls.push('sign');
    return 'signed-access';
  });
  const cleanupFailedRotation = vi.fn(async () => {});
  const service = createMfaCombinedRefreshService({
    enabled,
    findSession,
    sessionPolicy: { evaluate },
    rotateOrdinary,
    rotatePrivileged,
    requirePrivilegedAssurance,
    issueAccessToken,
    cleanupFailedRotation,
  });
  return {
    service,
    calls,
    findSession,
    evaluate,
    rotateOrdinary,
    rotatePrivileged,
    requirePrivilegedAssurance,
    issueAccessToken,
    cleanupFailedRotation,
  };
}

describe('inactive combined refresh service', () => {
  it('denies disabled and unknown policy decisions', async () => {
    const disabled = fixture('PASSWORD_ONLY', false);
    expect(await disabled.service.refresh(TOKEN)).toEqual({ decision: 'DENY' });
    expect(disabled.findSession).not.toHaveBeenCalled();
    const denied = fixture('ENROLLMENT_REQUIRED');
    expect(await denied.service.refresh(TOKEN)).toEqual({ decision: 'DENY' });
    expect(denied.rotateOrdinary).not.toHaveBeenCalled();
    expect(denied.rotatePrivileged).not.toHaveBeenCalled();
  });

  it('uses only ordinary rotation for an ordinary traveler', async () => {
    const f = fixture();
    expect((await f.service.refresh(TOKEN)).decision).toBe('ISSUED');
    expect(f.calls).toEqual(['ordinary-commit', 'sign']);
    expect(f.rotatePrivileged).not.toHaveBeenCalled();
    expect(f.cleanupFailedRotation).not.toHaveBeenCalled();
  });

  it('uses only privileged rotation with assurance checks', async () => {
    const f = fixture('MFA_REQUIRED');
    expect((await f.service.refresh(TOKEN)).decision).toBe('ISSUED');
    expect(f.calls).toEqual(['privileged-commit', 'assurance', 'sign', 'assurance']);
    expect(f.rotateOrdinary).not.toHaveBeenCalled();
  });

  it('never falls back to ordinary rotation after privileged denial', async () => {
    const f = fixture('MFA_REQUIRED');
    f.rotatePrivileged.mockResolvedValueOnce(false);
    expect(await f.service.refresh(TOKEN)).toEqual({ decision: 'DENY' });
    expect(f.rotateOrdinary).not.toHaveBeenCalled();
    expect(f.issueAccessToken).not.toHaveBeenCalled();
    expect(f.cleanupFailedRotation).not.toHaveBeenCalled();
  });

  it('attempts targeted cleanup when either rotation has an uncertain outcome', async () => {
    for (const decision of ['PASSWORD_ONLY', 'MFA_REQUIRED']) {
      const f = fixture(decision);
      const rotate = decision === 'MFA_REQUIRED' ? f.rotatePrivileged : f.rotateOrdinary;
      rotate.mockRejectedValueOnce(new Error('commit confirmation lost'));
      await expect(f.service.refresh(TOKEN)).rejects.toThrow('commit confirmation lost');
      expect(f.cleanupFailedRotation).toHaveBeenCalledWith({
        userId: 'user-one',
        sessionId: 'session-one',
        nextHash: expect.stringMatching(/^[a-f0-9]{64}$/),
      });
      expect(f.issueAccessToken).not.toHaveBeenCalled();
      expect(f.cleanupFailedRotation).toHaveBeenCalledOnce();
    }
  });

  it('withholds credentials if uncertain rotation cleanup also fails', async () => {
    const f = fixture();
    f.rotateOrdinary.mockRejectedValueOnce(new Error('commit confirmation lost'));
    f.cleanupFailedRotation.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(f.service.refresh(TOKEN)).rejects.toThrow('database unavailable');
    expect(f.issueAccessToken).not.toHaveBeenCalled();
  });

  it('denies a changed policy after rotation before signing', async () => {
    const f = fixture();
    f.evaluate.mockResolvedValueOnce({ decision: 'PASSWORD_ONLY' });
    f.evaluate.mockResolvedValueOnce({ decision: 'MFA_REQUIRED' });
    expect(await f.service.refresh(TOKEN)).toEqual({ decision: 'DENY' });
    expect(f.issueAccessToken).not.toHaveBeenCalled();
    expect(f.cleanupFailedRotation).toHaveBeenCalledOnce();
  });

  it('withholds credentials when the policy changes during signing', async () => {
    const f = fixture('MFA_REQUIRED');
    f.evaluate.mockResolvedValueOnce({ decision: 'MFA_REQUIRED' });
    f.evaluate.mockResolvedValueOnce({ decision: 'MFA_REQUIRED' });
    f.evaluate.mockResolvedValueOnce({ decision: 'PASSWORD_ONLY' });
    expect(await f.service.refresh(TOKEN)).toEqual({ decision: 'DENY' });
    expect(f.rotateOrdinary).not.toHaveBeenCalled();
  });
  it('cleans up the committed rotation when signing fails', async () => {
    const f = fixture();
    f.issueAccessToken.mockRejectedValueOnce(new Error('signing failed'));
    await expect(f.service.refresh(TOKEN)).rejects.toThrow('signing failed');
    expect(f.cleanupFailedRotation).toHaveBeenCalledWith({
      userId: 'user-one',
      sessionId: 'session-one',
      nextHash: expect.stringMatching(/^[a-f0-9]{64}$/),
    });
  });
});
