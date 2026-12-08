import { describe, expect, it, vi } from 'vitest';

import { createMfaPrivilegedRequestBoundary } from './mfa-privileged-request-boundary.js';

const identity = { userId: 'admin-one', sessionId: 'session-one' };

describe('inactive privileged request boundary', () => {
  it('requires independently validated MFA assurance', async () => {
    const evaluate = vi.fn(async () => ({ decision: 'ALLOW_MFA_ASSURED' }));
    const requireAssurance = createMfaPrivilegedRequestBoundary({
      assurancePolicy: { evaluate },
    });
    await expect(requireAssurance(identity)).resolves.toBeUndefined();
    expect(evaluate).toHaveBeenCalledWith(identity);
  });

  it('rejects password-only and denied decisions', async () => {
    for (const decision of ['ALLOW_PASSWORD_ONLY', 'DENY', 'UNKNOWN']) {
      const evaluate = vi.fn(async () => ({ decision }));
      const requireAssurance = createMfaPrivilegedRequestBoundary({
        assurancePolicy: { evaluate },
      });
      await expect(requireAssurance(identity)).rejects.toThrow();
    }
  });

  it('rejects missing session identity before consulting the policy', async () => {
    const evaluate = vi.fn();
    const requireAssurance = createMfaPrivilegedRequestBoundary({
      assurancePolicy: { evaluate },
    });
    await expect(requireAssurance({ userId: identity.userId })).rejects.toThrow();
    expect(evaluate).not.toHaveBeenCalled();
  });

  it('fails closed when the assurance dependency is unavailable', async () => {
    const evaluate = vi.fn(async () => {
      throw new Error('assurance unavailable');
    });
    const requireAssurance = createMfaPrivilegedRequestBoundary({
      assurancePolicy: { evaluate },
    });
    await expect(requireAssurance(identity)).rejects.toThrow('assurance unavailable');
  });
});
