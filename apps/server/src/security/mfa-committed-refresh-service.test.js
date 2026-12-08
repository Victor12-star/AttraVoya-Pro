import { createHash } from 'node:crypto';

import { describe, expect, it, vi } from 'vitest';

import { createMfaCommittedRefreshService } from './mfa-committed-refresh-service.js';

const TOKEN = 'a'.repeat(64);
const HASH = createHash('sha256').update(TOKEN).digest('hex');

function fixture(enabled = true) {
  const calls = [];
  const session = {
    id: 'session-one',
    userId: 'admin-one',
    refreshTokenHash: HASH,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
  };
  const findSession = vi.fn(async () => session);
  const rotate = vi.fn(async () => {
    calls.push('commit');
    return true;
  });
  const requirePrivilegedAssurance = vi.fn(async () => {
    calls.push('assurance');
  });
  const issueAccessToken = vi.fn(async () => {
    calls.push('sign');
    return 'signed-access';
  });
  const service = createMfaCommittedRefreshService({
    enabled,
    findSession,
    rotate,
    requirePrivilegedAssurance,
    issueAccessToken,
  });
  return {
    service,
    calls,
    session,
    findSession,
    rotate,
    issueAccessToken,
    requirePrivilegedAssurance,
  };
}

describe('inactive committed privileged refresh service', () => {
  it('does not look up disabled or malformed requests', async () => {
    const disabled = fixture(false);
    expect(await disabled.service.refresh(TOKEN)).toEqual({ decision: 'DENY' });
    expect(disabled.findSession).not.toHaveBeenCalled();
    const active = fixture();
    expect(await active.service.refresh('invalid')).toEqual({ decision: 'DENY' });
    expect(active.findSession).not.toHaveBeenCalled();
  });

  it('rotates before signing and checks assurance before and after signing', async () => {
    const { service, calls, findSession, rotate } = fixture();
    const result = await service.refresh(TOKEN);
    expect(result.decision).toBe('ISSUED');
    expect(findSession).toHaveBeenCalledWith(HASH);
    expect(calls).toEqual(['commit', 'assurance', 'sign', 'assurance']);
    if (!('refreshToken' in result)) throw new Error('Expected issued credentials.');
    const nextHash = createHash('sha256').update(result.refreshToken).digest('hex');
    expect(result.refreshToken).not.toBe(TOKEN);
    expect(rotate).toHaveBeenCalledWith({
      userId: 'admin-one',
      sessionId: 'session-one',
      currentHash: HASH,
      nextHash,
      now: expect.any(Date),
    });
  });

  it('rejects mismatched and expired sessions before rotation', async () => {
    const { service, session, rotate } = fixture();
    session.refreshTokenHash = 'b'.repeat(64);
    expect(await service.refresh(TOKEN)).toEqual({ decision: 'DENY' });
    session.refreshTokenHash = HASH;
    session.expiresAt = new Date(0);
    expect(await service.refresh(TOKEN)).toEqual({ decision: 'DENY' });
    expect(rotate).not.toHaveBeenCalled();
  });

  it('never signs after a stale rotation or transaction failure', async () => {
    const { service, rotate, issueAccessToken } = fixture();
    rotate.mockResolvedValueOnce(false);
    expect(await service.refresh(TOKEN)).toEqual({ decision: 'DENY' });
    rotate.mockRejectedValueOnce(new Error('commit failed'));
    await expect(service.refresh(TOKEN)).rejects.toThrow('commit failed');
    expect(issueAccessToken).not.toHaveBeenCalled();
  });

  it('returns no credentials if assurance fails after rotation or signing', async () => {
    const { service, requirePrivilegedAssurance, issueAccessToken } = fixture();
    requirePrivilegedAssurance.mockRejectedValueOnce(new Error('assurance denied'));
    await expect(service.refresh(TOKEN)).rejects.toThrow('assurance denied');
    expect(issueAccessToken).not.toHaveBeenCalled();
    requirePrivilegedAssurance.mockResolvedValueOnce(undefined);
    requirePrivilegedAssurance.mockRejectedValueOnce(new Error('assurance revoked'));
    await expect(service.refresh(TOKEN)).rejects.toThrow('assurance revoked');
  });
});
