import { resolveDedicatedAuthenticationKeys } from './authentication-key-configuration.js';
import { createPasswordAttemptReservation } from './password-attempt-reservation.js';
import { createPasswordSourceReservation } from './password-source-reservation.js';
import { createTrustedPasswordSourceResolver } from './password-source-trust.js';

/**
 * Route-free admission boundary. The request must be the server-owned
 * request object, never a request-shaped value from a submitted body.
 * Source reservations remain consumed if account admission fails.
 */
export function createPasswordAdmission({ resolveSource, reserveSource, reserveIdentity }) {
  if (
    typeof resolveSource !== 'function' ||
    typeof reserveSource !== 'function' ||
    typeof reserveIdentity !== 'function'
  ) {
    throw new TypeError('Password admission dependencies are required.');
  }

  return async function admitPassword({ request, email }) {
    try {
      const source = resolveSource(request);
      if (typeof source !== 'string' || !source) return false;
      if ((await reserveSource(source)) !== true) return false;
      return (await reserveIdentity(email)) === true;
    } catch {
      // Fail closed without attaching database errors, source addresses or
      // account identities to the error exposed by this boundary.
      throw new Error('Authentication admission unavailable.');
    }
  };
}

/**
 * Compose the inactive admission service with independently validated keys.
 * The deployment must verify proxy topology and key consistency separately.
 */
export function createConfiguredPasswordAdmission({ prismaClient, environment, proxy }) {
  const keys = resolveDedicatedAuthenticationKeys(environment);
  return createPasswordAdmission({
    resolveSource: createTrustedPasswordSourceResolver(proxy),
    reserveSource: createPasswordSourceReservation({
      prismaClient,
      identityKey: keys.passwordSourceIdentityKey,
    }),
    reserveIdentity: createPasswordAttemptReservation({
      prismaClient,
      identityKey: keys.passwordAttemptIdentityKey,
    }),
  });
}
