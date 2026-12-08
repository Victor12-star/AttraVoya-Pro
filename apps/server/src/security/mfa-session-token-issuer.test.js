import { describe, expect, it, vi } from 'vitest';

import { createMfaSessionTokenIssuer } from './mfa-session-token-issuer.js';

function fixture() {
  const userId = 'admin-one';
  const session = {
    id: 'session-one',
    userId,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
  };
  const isActive = vi.fn(async () => true);
  const signAccessToken = vi.fn(async (_claims) => 'signed-token');
  const issue = createMfaSessionTokenIssuer({
    sessionRepository: { isActive },
    signAccessToken,
  });
  return { issue, userId, session, isActive, signAccessToken };
}

describe('inactive session-bound access token issuer', () => {
  it('signs only session-bound identity for a current persisted session', async () => {
    const { issue, userId, session, isActive, signAccessToken } = fixture();
    expect(await issue({ userId, session })).toBe('signed-token');
    expect(signAccessToken).toHaveBeenCalledWith({ sub: userId, sid: session.id });
    expect(isActive).toHaveBeenCalledTimes(2);
    expect(isActive).toHaveBeenCalledWith({ userId, sessionId: session.id });
  });

  it('rejects mismatched and expired sessions before signing', async () => {
    const { issue, userId, session, signAccessToken } = fixture();
    await expect(issue({ userId: 'other-user', session })).rejects.toThrow();
    session.expiresAt = new Date(0);
    await expect(issue({ userId, session })).rejects.toThrow();
    expect(signAccessToken).not.toHaveBeenCalled();
  });

  it('rejects a revoked session before signing or returning a token', async () => {
    const { issue, userId, session, isActive, signAccessToken } = fixture();
    isActive.mockResolvedValueOnce(false);
    await expect(issue({ userId, session })).rejects.toThrow();
    expect(signAccessToken).not.toHaveBeenCalled();
    isActive.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    await expect(issue({ userId, session })).rejects.toThrow();
  });

  it('fails closed on signing and persistence failures', async () => {
    const { issue, userId, session, isActive, signAccessToken } = fixture();
    isActive.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(issue({ userId, session })).rejects.toThrow('database unavailable');
    signAccessToken.mockRejectedValueOnce(new Error('signer unavailable'));
    await expect(issue({ userId, session })).rejects.toThrow('signer unavailable');
    signAccessToken.mockResolvedValueOnce('');
    await expect(issue({ userId, session })).rejects.toThrow('signing failed');
  });
});
