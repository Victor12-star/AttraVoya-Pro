import { parseMfaEncryptionKey } from './mfa-key-configuration.js';

const dedicatedNames = [
  'MFA_ENCRYPTION_KEY',
  'PASSWORD_ATTEMPT_IDENTITY_KEY',
  'PASSWORD_SOURCE_IDENTITY_KEY',
];

const existingNames = ['JWT_ACCESS_SECRET', 'COOKIE_SECRET', 'DATA_ENCRYPTION_KEY'];

function parseDedicatedKey(value, name) {
  try {
    const key = parseMfaEncryptionKey(value);
    if (key.every((byte) => byte === key[0])) throw new TypeError('Repeated bytes.');
    return key;
  } catch {
    // Do not include secret values or decoder error details.
    throw new TypeError(`Invalid dedicated security key: ${name}.`);
  }
}

function matchesExistingSecret(key, secret) {
  const candidate = secret.trim();
  return (
    Buffer.from(secret, 'utf8').equals(key) ||
    Buffer.from(candidate, 'utf8').equals(key) ||
    candidate === key.toString('base64url') ||
    candidate === `${key.toString('base64url')}=` ||
    candidate === key.toString('base64') ||
    candidate === key.toString('base64').replace(/=+$/, '') ||
    candidate.toLowerCase() === key.toString('hex')
  );
}

/**
 * Inactive configuration boundary. Call only when composing the new security
 * services. Keys must be generated independently and provisioned securely.
 * Equality checks detect reuse, not entropy or independence of generation.
 * @param {Record<string, string | undefined>} environment
 */
export function resolveDedicatedAuthenticationKeys(environment) {
  if (!environment || typeof environment !== 'object') {
    throw new TypeError('Authentication security configuration is required.');
  }

  const keys = dedicatedNames.map((name) => parseDedicatedKey(environment[name], name));
  for (let i = 0; i < keys.length; i += 1) {
    for (let j = i + 1; j < keys.length; j += 1) {
      if (keys[i].equals(keys[j])) {
        throw new TypeError('Dedicated authentication security keys must be distinct.');
      }
    }
  }

  for (const name of existingNames) {
    const secret = environment[name];
    if (typeof secret !== 'string' || secret.trim().length < 32) {
      throw new TypeError(`Existing security configuration is required: ${name}.`);
    }
    if (keys.some((key) => matchesExistingSecret(key, secret))) {
      throw new TypeError(`Dedicated authentication key reuse detected: ${name}.`);
    }
  }

  const [mfaEncryptionKey, passwordAttemptIdentityKey, passwordSourceIdentityKey] = keys;
  return { mfaEncryptionKey, passwordAttemptIdentityKey, passwordSourceIdentityKey };
}
