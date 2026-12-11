import { createHash } from 'node:crypto';

import argon2 from 'argon2';
import { forgotPasswordSchema, resetPasswordSchema } from '@attravoya/validation';

import { resolveDedicatedAuthenticationKeys } from './authentication-key-configuration.js';
import { createPasswordAdmission } from './password-admission.js';
import { createPasswordAttemptReservation } from './password-attempt-reservation.js';
import { createCoordinatedPasswordMutation } from './password-mutation-coordinator.js';
import { createCoordinatedPasswordResetIssuance } from './password-reset-issuance.js';
import { createPasswordSourceReservation } from './password-source-reservation.js';
import { createTrustedPasswordSourceResolver } from './password-source-trust.js';

const MESSAGE = 'If an account exists for that email, password-reset instructions will be sent.';

/**
 * Route-free reset boundary. Never return reset tokens or email addresses to
 * public callers. The request must be the actual trusted server request.
 */
export function createPasswordResetService({
  admitRequest,
  admitSubmission,
  issueReset,
  deliverReset,
  hashPassword,
  resetPassword,
}) {
  if (
    ![admitRequest, admitSubmission, issueReset, deliverReset, hashPassword, resetPassword].every(
      (dependency) => typeof dependency === 'function',
    )
  ) {
    throw new TypeError('Password reset service dependencies are required.');
  }

  return Object.freeze({
    async requestReset({ request, email }) {
      const parsed = forgotPasswordSchema.safeParse({ email });
      if (!parsed.success) return { message: MESSAGE };
      try {
        if ((await admitRequest({ request, email: parsed.data.email })) === true) {
          const result = await issueReset(parsed.data.email);
          if (result) {
            await deliverReset({ email: result.email, token: result.resetToken });
          }
        }
      } catch {
        // Keep the response identical for denied, absent and failed accounts.
        // Never attach token material or provider error details.
      }
      return { message: MESSAGE };
    },

    async submitReset({ request, token, password }) {
      try {
        if ((await admitSubmission(request)) !== true) return false;
        const parsed = resetPasswordSchema.safeParse({ token, password });
        if (!parsed.success) return false;
        if (!/^[A-Za-z0-9_-]{64}$/.test(parsed.data.token)) return false;
        const tokenHash = createHash('sha256').update(parsed.data.token).digest('hex');
        const passwordHash = await hashPassword(parsed.data.password);
        return Boolean(await resetPassword({ tokenHash, passwordHash }));
      } catch {
        return false;
      }
    },
  });
}

/** Inactive composition. The caller must supply a trusted delivery adapter. */
export function createConfiguredPasswordResetService({
  prismaClient,
  environment,
  proxy,
  deliverReset,
}) {
  const keys = resolveDedicatedAuthenticationKeys(environment);
  const resolveSource = createTrustedPasswordSourceResolver(proxy);
  const reserveSource = createPasswordSourceReservation({
    prismaClient,
    identityKey: keys.passwordSourceIdentityKey,
  });
  const admitRequest = createPasswordAdmission({
    resolveSource,
    reserveSource,
    reserveIdentity: createPasswordAttemptReservation({
      prismaClient,
      identityKey: keys.passwordAttemptIdentityKey,
      purpose: 'reset-request',
    }),
  });
  const mutation = createCoordinatedPasswordMutation({ prismaClient });
  return createPasswordResetService({
    admitRequest,
    async admitSubmission(request) {
      const source = resolveSource(request);
      return typeof source === 'string' && (await reserveSource(source)) === true;
    },
    issueReset: createCoordinatedPasswordResetIssuance({ prismaClient }),
    deliverReset,
    hashPassword: (password) => argon2.hash(password, { type: argon2.argon2id }),
    resetPassword: mutation.reset,
  });
}
