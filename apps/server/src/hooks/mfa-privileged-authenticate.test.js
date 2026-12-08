import { describe, expect, it, vi } from 'vitest';

import { createMfaPrivilegedRequestBoundary } from '../security/mfa-privileged-request-boundary.js';
import { createMfaPrivilegedAuthenticateHook } from './mfa-privileged-authenticate.js';

const identity = { userId: 'admin-one', sessionId: 'session-one' };

function fixture() {
  const jwtVerify = vi.fn(async () => ({ sub: identity.userId, sid: identity.sessionId }));
  const isActive = vi.fn(async () => true);
  const evaluate = vi.fn(async () => ({ decision: 'ALLOW_MFA_ASSURED' }));
  const hook = createMfaPrivilegedAuthenticateHook({
    sessionRepository: { isActive },
    requirePrivilegedAssurance: createMfaPrivilegedRequestBoundary({
      assurancePolicy: { evaluate },
    }),
  });
  return { hook, jwtVerify, isActive, evaluate };
}

describe('inactive privileged authentication hook', () => {
  it('requires verified token identity, active session and independent assurance', async () => {
    const { hook, jwtVerify, isActive, evaluate } = fixture();
    await expect(hook({ jwtVerify })).resolves.toBeUndefined();
    expect(jwtVerify).toHaveBeenCalledOnce();
    expect(isActive).toHaveBeenCalledTimes(2);
    expect(isActive).toHaveBeenNthCalledWith(1, identity);
    expect(isActive).toHaveBeenNthCalledWith(2, identity);
    expect(evaluate).toHaveBeenCalledWith(identity);
  });

  it('rejects invalid signatures and legacy subject-only tokens', async () => {
    const { hook, jwtVerify, isActive, evaluate } = fixture();
    jwtVerify.mockRejectedValueOnce(new Error('invalid signature'));
    await expect(hook({ jwtVerify })).rejects.toThrow();
    jwtVerify.mockResolvedValueOnce(/** @type {any} */ ({ sub: identity.userId }));
    await expect(hook({ jwtVerify })).rejects.toThrow();
    expect(isActive).not.toHaveBeenCalled();
    expect(evaluate).not.toHaveBeenCalled();
  });

  it('rejects inactive sessions before assurance evaluation', async () => {
    const { hook, jwtVerify, isActive, evaluate } = fixture();
    isActive.mockResolvedValueOnce(false);
    await expect(hook({ jwtVerify })).rejects.toThrow();
    expect(evaluate).not.toHaveBeenCalled();
  });

  it('rejects password-only assurance and newly revoked sessions', async () => {
    const { hook, jwtVerify, isActive, evaluate } = fixture();
    evaluate.mockResolvedValueOnce({ decision: 'ALLOW_PASSWORD_ONLY' });
    await expect(hook({ jwtVerify })).rejects.toThrow();
    isActive.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    await expect(hook({ jwtVerify })).rejects.toThrow();
  });

  it('fails closed on database or assurance errors', async () => {
    const { hook, jwtVerify, isActive, evaluate } = fixture();
    isActive.mockRejectedValueOnce(new Error('session database unavailable'));
    await expect(hook({ jwtVerify })).rejects.toThrow('session database unavailable');
    evaluate.mockRejectedValueOnce(new Error('assurance unavailable'));
    await expect(hook({ jwtVerify })).rejects.toThrow('assurance unavailable');
  });
});
