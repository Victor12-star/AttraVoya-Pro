import { describe, expect, it } from 'vitest';

import { resolveDedicatedAuthenticationKeys } from './authentication-key-configuration.js';

function key(offset) {
  return Buffer.from(Array.from({ length: 32 }, (_, index) => index + offset));
}

function fixture() {
  return {
    MFA_ENCRYPTION_KEY: key(1).toString('base64url'),
    PASSWORD_ATTEMPT_IDENTITY_KEY: key(2).toString('base64url'),
    PASSWORD_SOURCE_IDENTITY_KEY: key(3).toString('base64url'),
    JWT_ACCESS_SECRET: 'test-only-jwt-secret-not-for-deployment',
    COOKIE_SECRET: 'test-only-cookie-secret-not-for-deployment',
    DATA_ENCRYPTION_KEY: key(4).toString('hex'),
  };
}

describe('inactive dedicated authentication key configuration', () => {
  it('resolves three distinct canonical keys as fresh buffers', () => {
    const environment = fixture();
    const first = resolveDedicatedAuthenticationKeys(environment);
    expect(first.mfaEncryptionKey).toEqual(key(1));
    expect(first.passwordAttemptIdentityKey).toEqual(key(2));
    expect(first.passwordSourceIdentityKey).toEqual(key(3));
    first.passwordAttemptIdentityKey.fill(0);
    expect(resolveDedicatedAuthenticationKeys(environment).passwordAttemptIdentityKey).toEqual(
      key(2),
    );
  });

  it('fails closed for missing, malformed, padded and repeated-byte keys', () => {
    for (const candidate of [
      undefined,
      '',
      'invalid',
      key(2).toString('base64'),
      Buffer.alloc(32, 1).toString('base64url'),
    ]) {
      expect(() =>
        resolveDedicatedAuthenticationKeys({
          ...fixture(),
          PASSWORD_SOURCE_IDENTITY_KEY: candidate,
        }),
      ).toThrow('Invalid dedicated security key: PASSWORD_SOURCE_IDENTITY_KEY.');
    }
  });

  it('rejects reuse between every pair of dedicated keys', () => {
    const names = [
      'MFA_ENCRYPTION_KEY',
      'PASSWORD_ATTEMPT_IDENTITY_KEY',
      'PASSWORD_SOURCE_IDENTITY_KEY',
    ];
    for (let i = 0; i < names.length; i += 1) {
      for (let j = i + 1; j < names.length; j += 1) {
        const environment = fixture();
        environment[names[j]] = environment[names[i]];
        expect(() => resolveDedicatedAuthenticationKeys(environment)).toThrow('must be distinct');
      }
    }
  });

  it('rejects reuse of existing secrets in common encodings without exposing values', () => {
    const encodings = [
      key(2).toString('hex'),
      key(2).toString('hex').toUpperCase(),
      key(2).toString('base64url'),
      key(2).toString('base64'),
      key(2).toString('base64').replace(/=+$/, ''),
    ];
    for (const name of ['JWT_ACCESS_SECRET', 'COOKIE_SECRET', 'DATA_ENCRYPTION_KEY']) {
      for (const encoded of encodings) {
        expect(() => resolveDedicatedAuthenticationKeys({ ...fixture(), [name]: encoded })).toThrow(
          `Dedicated authentication key reuse detected: ${name}.`,
        );
      }
    }
  });

  it('requires the existing security configuration for comparison', () => {
    expect(() =>
      resolveDedicatedAuthenticationKeys({ ...fixture(), JWT_ACCESS_SECRET: undefined }),
    ).toThrow('Existing security configuration is required: JWT_ACCESS_SECRET.');
  });
});
