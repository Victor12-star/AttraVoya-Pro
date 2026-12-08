import { AuthenticationError, AuthorizationError } from '../errors/app-error.js';

const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * Inactive protected-request boundary. The session identity must originate
 * from a verified access credential bound to a server-issued session.
 * The current subject-only JWT issuer does not satisfy this contract.
 * No live route imports this module.
 */
export function createMfaPrivilegedRequestBoundary({ assurancePolicy }) {
  if (typeof assurancePolicy?.evaluate !== 'function') {
    throw new TypeError('Privileged request assurance policy is required.');
  }

  /** @param {{userId?: string, sessionId?: string}} [input] */
  return async function requirePrivilegedAssurance({ userId, sessionId } = {}) {
    if (
      typeof userId !== 'string' ||
      !ID_PATTERN.test(userId) ||
      typeof sessionId !== 'string' ||
      !ID_PATTERN.test(sessionId)
    ) {
      throw new AuthenticationError();
    }

    // Password-only eligibility is never sufficient for a privileged route.
    // Dependency failures propagate without allowing the protected operation.
    const result = await assurancePolicy.evaluate({ userId, sessionId });
    if (result?.decision !== 'ALLOW_MFA_ASSURED') {
      throw new AuthorizationError();
    }
  };
}
