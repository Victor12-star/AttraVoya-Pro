const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * Prepare claims from a trusted, committed session. This does not sign tokens,
 * authorize requests or activate the live token issuer.
 * @param {{userId: string, session: any, now?: number}} input
 */
export function createSessionTokenClaims({ userId, session, now = Date.now() }) {
  if (
    typeof userId !== 'string' ||
    !ID_PATTERN.test(userId) ||
    session?.userId !== userId ||
    typeof session?.id !== 'string' ||
    !ID_PATTERN.test(session.id) ||
    session.revokedAt != null ||
    !(session.expiresAt instanceof Date) ||
    !Number.isFinite(session.expiresAt.getTime()) ||
    !Number.isSafeInteger(now) ||
    now < 0 ||
    session.expiresAt.getTime() <= now
  ) {
    throw new TypeError('Valid server-issued session is required.');
  }

  return Object.freeze({ sub: userId, sid: session.id });
}

/**
 * Extract identity only from an already cryptographically verified access
 * token. The result still requires current database session validation.
 * @param {any} payload
 */
export function readSessionTokenIdentity(payload) {
  if (
    typeof payload?.sub !== 'string' ||
    !ID_PATTERN.test(payload.sub) ||
    typeof payload?.sid !== 'string' ||
    !ID_PATTERN.test(payload.sid)
  ) {
    return null;
  }

  return Object.freeze({ userId: payload.sub, sessionId: payload.sid });
}
