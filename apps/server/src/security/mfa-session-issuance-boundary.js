const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const CHALLENGE_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const CODE_PATTERN = /^[0-9]{6}$/;

const DENY = Object.freeze({ decision: 'DENY' });

/**
 * Inactive, fail-closed composition boundary for future MFA-protected session
 * issuance. No live authentication route imports or activates this helper.
 *
 * The password authenticator MUST verify credentials and active account state
 * server-side. The account lock MUST be the same transaction-scoped PostgreSQL
 * lock used by role changes, session revocation and refresh rotation.
 * Challenge consumption MUST be atomic, single-use and bound to this user.
 * Policy reads, proof consumption and session issuance MUST use the same
 * lock-held transaction; do not return or publish tokens if it fails.
 *
 * Never enable this coordinator on production authentication until every
 * login, refresh, session-creation and privileged-request path participates
 * in that protocol; refer to docs/security/mfa-token-issuance-cutover-gates.md.
 *
 * @param {{
 *   enabled?: boolean,
 *   authenticatePassword: (credentials: any) => Promise<{userId: string} | null>,
 *   sessionPolicy: {evaluate: (userId: string, tx: any) => Promise<{decision: string}>},
 *   withAccountLock: (userId: string, action: (tx: any) => Promise<any>) => Promise<any>,
 *   completeMfaChallenge: (input: {
 *     userId: string, challengeToken: string, code: string, tx: any
 *   }) => Promise<boolean>,
 *   issueSession: (input: {userId: string, assurance: string, tx: any}) => Promise<any>
 * }} dependencies
 */
export function createMfaSessionIssuanceBoundary({
  enabled = false,
  authenticatePassword,
  sessionPolicy,
  withAccountLock,
  completeMfaChallenge,
  issueSession,
}) {
  if (
    typeof enabled !== 'boolean' ||
    typeof authenticatePassword !== 'function' ||
    typeof sessionPolicy?.evaluate !== 'function' ||
    typeof withAccountLock !== 'function' ||
    typeof completeMfaChallenge !== 'function' ||
    typeof issueSession !== 'function'
  ) {
    throw new TypeError('MFA session issuance boundary requires trusted dependencies.');
  }

  return Object.freeze({
    /** @param {{credentials?: any, challengeToken?: string, code?: string}} [input] */
    async issue({ credentials, challengeToken, code } = {}) {
      // An inactive boundary must never fall back to password-only issuance.
      if (!enabled) return DENY;

      const authenticated = await authenticatePassword(credentials);
      const userId = authenticated?.userId;
      if (typeof userId !== 'string' || !ID_PATTERN.test(userId)) return DENY;

      return withAccountLock(userId, async (tx) => {
        if (!tx || typeof tx !== 'object') {
          throw new TypeError('MFA issuance requires a lock-held database transaction.');
        }
        const policy = await sessionPolicy.evaluate(userId, tx);
        if (policy?.decision === 'PASSWORD_ONLY') {
          return issueSession({ userId, assurance: 'PASSWORD_ONLY', tx });
        }
        if (policy?.decision !== 'MFA_REQUIRED') return DENY;

        if (
          typeof challengeToken !== 'string' ||
          !CHALLENGE_PATTERN.test(challengeToken) ||
          typeof code !== 'string' ||
          !CODE_PATTERN.test(code)
        ) {
          return DENY;
        }
        const consumed = await completeMfaChallenge({ userId, challengeToken, code, tx });
        if (consumed !== true) return DENY;

        // A privilege or factor change during challenge consumption must not
        // produce credentials, even when the proof was already consumed.
        const currentPolicy = await sessionPolicy.evaluate(userId, tx);
        if (currentPolicy?.decision !== 'MFA_REQUIRED') return DENY;
        return issueSession({ userId, assurance: 'MFA_VERIFIED', tx });
      });
    },
  });
}
