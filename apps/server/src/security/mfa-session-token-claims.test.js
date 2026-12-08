import { describe, expect, it } from 'vitest';

import { createSessionTokenClaims, readSessionTokenIdentity } from './mfa-session-token-claims.js';

const now = 1_800_000_000_000;
const session = {
  id: 'session-one',
  userId: 'admin-one',
  expiresAt: new Date(now + 60_000),
  revokedAt: null,
};

describe('inactive session-bound access token claims', () => {
  it('binds only the trusted account and committed session identities', () => {
    const claims = createSessionTokenClaims({ userId: session.userId, session, now });
    expect(claims).toEqual({ sub: 'admin-one', sid: 'session-one' });
    expect(readSessionTokenIdentity(claims)).toEqual({
      userId: 'admin-one',
      sessionId: 'session-one',
    });
  });

  it('rejects mismatched, invalid, expired or revoked sessions', () => {
    for (const invalid of [
      { ...session, userId: 'other-user' },
      { ...session, id: '' },
      { ...session, expiresAt: new Date(now) },
      { ...session, expiresAt: new Date(NaN) },
      { ...session, revokedAt: new Date(now) },
    ]) {
      const input = { userId: session.userId, session: invalid, now };
      expect(() => createSessionTokenClaims(input)).toThrow();
    }
  });

  it('rejects subject-only and malformed verified payloads', () => {
    for (const payload of [null, {}, { sub: 'admin-one' }, { sub: 'admin-one', sid: 1 }]) {
      expect(readSessionTokenIdentity(payload)).toBeNull();
    }
  });

  it('does not trust role or MFA claims from the token payload', () => {
    const payload = { sub: 'admin-one', sid: 'session-one', mfa: true, role: 'SUPER_ADMIN' };
    expect(readSessionTokenIdentity(payload)).toEqual({
      userId: 'admin-one',
      sessionId: 'session-one',
    });
  });
});
