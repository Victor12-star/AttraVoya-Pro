import { describe, expect, it, vi } from 'vitest';

import { createMfaSessionIssuanceBoundary } from './mfa-session-issuance-boundary.js';

const USER_ID = 'admin-one';
const TOKEN = 'a'.repeat(43);
const CODE = '123456';
const CREDENTIALS = { email: 'admin@example.test', password: 'valid-password' };

function fixture({ enabled = true, decision = 'MFA_REQUIRED' } = {}) {
  const calls = [];
  const tx = { transaction: 'trusted-test-transaction' };
  const authenticatePassword = vi.fn(async () => {
    calls.push('password');
    return { userId: USER_ID };
  });
  const sessionPolicy = {
    evaluate: vi.fn(async () => {
      calls.push('policy');
      return { decision };
    }),
  };
  const withAccountLock = vi.fn(async (_userId, action) => {
    calls.push('lock');
    const result = await action(tx);
    calls.push('commit');
    return result;
  });
  const completeMfaChallenge = vi.fn(async () => {
    calls.push('challenge');
    return true;
  });
  const issueSession = vi.fn(async () => {
    calls.push('issue');
    return { accessToken: 'issued-by-trusted-test-callback' };
  });
  const boundary = createMfaSessionIssuanceBoundary({
    enabled,
    authenticatePassword,
    sessionPolicy,
    withAccountLock,
    completeMfaChallenge,
    issueSession,
  });
  const input = { credentials: CREDENTIALS, challengeToken: TOKEN, code: CODE };
  return {
    boundary,
    input,
    calls,
    tx,
    authenticatePassword,
    sessionPolicy,
    withAccountLock,
    completeMfaChallenge,
    issueSession,
  };
}

describe('inactive MFA session issuance boundary', () => {
  it('is disabled by default and cannot issue a password-only fallback', async () => {
    const {
      authenticatePassword,
      sessionPolicy,
      withAccountLock,
      completeMfaChallenge,
      issueSession,
    } = fixture({ enabled: false });
    const disabled = createMfaSessionIssuanceBoundary({
      authenticatePassword,
      sessionPolicy,
      withAccountLock,
      completeMfaChallenge,
      issueSession,
    });
    expect(await disabled.issue({ credentials: CREDENTIALS })).toEqual({ decision: 'DENY' });
    expect(authenticatePassword).not.toHaveBeenCalled();
    expect(withAccountLock).not.toHaveBeenCalled();
    expect(issueSession).not.toHaveBeenCalled();
  });

  it('requires all trusted components and a boolean activation setting', () => {
    const { authenticatePassword, sessionPolicy, withAccountLock, completeMfaChallenge } =
      fixture();
    expect(() =>
      createMfaSessionIssuanceBoundary({
        enabled: /** @type {any} */ ('true'),
        authenticatePassword,
        sessionPolicy,
        withAccountLock,
        completeMfaChallenge,
        issueSession: vi.fn(),
      }),
    ).toThrow('trusted dependencies');
  });

  it('rejects invalid credentials and identities before taking an account lock', async () => {
    const { boundary, authenticatePassword, withAccountLock, issueSession, input } = fixture();
    authenticatePassword.mockResolvedValueOnce(/** @type {any} */ (null));
    expect(await boundary.issue(input)).toEqual({ decision: 'DENY' });
    authenticatePassword.mockResolvedValueOnce({ userId: '../admin' });
    expect(await boundary.issue(input)).toEqual({ decision: 'DENY' });
    expect(withAccountLock).not.toHaveBeenCalled();
    expect(issueSession).not.toHaveBeenCalled();
  });

  it('issues ordinary-user sessions only after server-side password and lock checks', async () => {
    const {
      boundary,
      input,
      calls,
      tx,
      sessionPolicy,
      issueSession,
      completeMfaChallenge,
      withAccountLock,
    } = fixture({ decision: 'PASSWORD_ONLY' });
    expect(await boundary.issue({ credentials: input.credentials })).toEqual({
      accessToken: 'issued-by-trusted-test-callback',
    });
    expect(withAccountLock).toHaveBeenCalledWith(USER_ID, expect.any(Function));
    expect(sessionPolicy.evaluate).toHaveBeenCalledWith(USER_ID, tx);
    expect(issueSession).toHaveBeenCalledWith({
      userId: USER_ID,
      assurance: 'PASSWORD_ONLY',
      tx,
    });
    expect(completeMfaChallenge).not.toHaveBeenCalled();
    expect(calls).toEqual(['password', 'lock', 'policy', 'issue', 'commit']);
  });

  it('requires a one-time MFA challenge and rechecks authorization under the account lock', async () => {
    const { boundary, input, calls, tx, sessionPolicy, completeMfaChallenge, issueSession } =
      fixture();
    expect(await boundary.issue(input)).toEqual({
      accessToken: 'issued-by-trusted-test-callback',
    });
    expect(completeMfaChallenge).toHaveBeenCalledWith({
      userId: USER_ID,
      challengeToken: TOKEN,
      code: CODE,
      tx,
    });
    expect(sessionPolicy.evaluate).toHaveBeenCalledTimes(2);
    expect(sessionPolicy.evaluate).toHaveBeenNthCalledWith(1, USER_ID, tx);
    expect(sessionPolicy.evaluate).toHaveBeenNthCalledWith(2, USER_ID, tx);
    expect(issueSession).toHaveBeenCalledWith({
      userId: USER_ID,
      assurance: 'MFA_VERIFIED',
      tx,
    });
    expect(calls).toEqual(['password', 'lock', 'policy', 'challenge', 'policy', 'issue', 'commit']);
  });

  it('does not consume MFA codes when enrollment is missing or the account is inactive', async () => {
    for (const decision of ['ENROLLMENT_REQUIRED', 'DENY', 'UNKNOWN']) {
      const { boundary, input, completeMfaChallenge, issueSession } = fixture({ decision });
      expect(await boundary.issue(input)).toEqual({ decision: 'DENY' });
      expect(completeMfaChallenge).not.toHaveBeenCalled();
      expect(issueSession).not.toHaveBeenCalled();
    }
  });

  it('rejects invalid challenges and unsuccessful consumption without issuing tokens', async () => {
    const { boundary, input, completeMfaChallenge, issueSession } = fixture();
    for (const bad of [
      { ...input, challengeToken: 'weak' },
      { ...input, code: 'not-a-code' },
    ]) {
      expect(await boundary.issue(bad)).toEqual({ decision: 'DENY' });
    }
    expect(completeMfaChallenge).not.toHaveBeenCalled();
    completeMfaChallenge.mockResolvedValueOnce(false);
    expect(await boundary.issue(input)).toEqual({ decision: 'DENY' });
    expect(issueSession).not.toHaveBeenCalled();
  });

  it('denies privileged issuance if role or factor status changes during challenge use', async () => {
    const { boundary, input, sessionPolicy, issueSession, completeMfaChallenge } = fixture();
    sessionPolicy.evaluate
      .mockResolvedValueOnce({ decision: 'MFA_REQUIRED' })
      .mockResolvedValueOnce({ decision: 'PASSWORD_ONLY' });
    expect(await boundary.issue(input)).toEqual({ decision: 'DENY' });
    expect(completeMfaChallenge).toHaveBeenCalledOnce();
    expect(issueSession).not.toHaveBeenCalled();
  });

  it('rejects a lock callback without a database transaction', async () => {
    const { boundary, input, withAccountLock, sessionPolicy, issueSession } = fixture();
    withAccountLock.mockImplementationOnce(async (_userId, action) => action());
    await expect(boundary.issue(input)).rejects.toThrow('lock-held database transaction');
    expect(sessionPolicy.evaluate).not.toHaveBeenCalled();
    expect(issueSession).not.toHaveBeenCalled();
  });

  it('fails closed on password, lock, proof, and policy persistence errors', async () => {
    const {
      boundary,
      input,
      authenticatePassword,
      withAccountLock,
      completeMfaChallenge,
      sessionPolicy,
      issueSession,
    } = fixture();
    authenticatePassword.mockRejectedValueOnce(new Error('password unavailable'));
    await expect(boundary.issue(input)).rejects.toThrow('password unavailable');
    withAccountLock.mockRejectedValueOnce(new Error('account lock unavailable'));
    await expect(boundary.issue(input)).rejects.toThrow('account lock unavailable');
    completeMfaChallenge.mockRejectedValueOnce(new Error('challenge unavailable'));
    await expect(boundary.issue(input)).rejects.toThrow('challenge unavailable');
    sessionPolicy.evaluate.mockRejectedValueOnce(new Error('authorization unavailable'));
    await expect(boundary.issue(input)).rejects.toThrow('authorization unavailable');
    expect(issueSession).not.toHaveBeenCalled();
  });
});
