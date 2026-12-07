import { isMfaAccountLockedTransaction } from './mfa-account-lock-coordinator.js';
import { createMfaAssuranceWriteRepository } from './mfa-assurance-write-repository.js';

const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const HASH_PATTERN = /^[a-f0-9]{64}$/;
const MAX_ASSURANCE_MS = 12 * 60 * 60 * 1000;

/**
 * Inactive session persistence adapter. Invoke only after server-side password
 * and policy checks (and successful challenge consumption for MFA_VERIFIED),
 * inside the caller-owned account-lock transaction. Never pass a root client.
 * A failure must escape the transaction callback to trigger rollback.
 * This adapter neither signs nor returns bearer credentials.
 */
export function createMfaSessionPersistence() {
  return Object.freeze({
    /**
     * @param {{userId: string, assurance: string, refreshTokenHash: string,
     * expiresAt: Date, now: Date, tx: any}} input
     */
    async persist({ userId, assurance, refreshTokenHash, expiresAt, now, tx }) {
      if (
        typeof userId !== 'string' ||
        !ID_PATTERN.test(userId) ||
        !['PASSWORD_ONLY', 'MFA_VERIFIED'].includes(assurance) ||
        typeof refreshTokenHash !== 'string' ||
        !HASH_PATTERN.test(refreshTokenHash) ||
        !(now instanceof Date) ||
        !Number.isFinite(now.getTime()) ||
        !(expiresAt instanceof Date) ||
        !Number.isFinite(expiresAt.getTime()) ||
        expiresAt.getTime() <= now.getTime()
      ) {
        throw new TypeError('Invalid server-issued session persistence input.');
      }
      if (
        typeof tx?.authSession?.create !== 'function' ||
        !isMfaAccountLockedTransaction(tx, userId)
      ) {
        throw new TypeError('Session persistence requires a lock-held database transaction.');
      }

      const assuranceRepository =
        assurance === 'MFA_VERIFIED'
          ? createMfaAssuranceWriteRepository({ prismaClient: tx })
          : null;

      const session = await tx.authSession.create({
        data: { userId, refreshTokenHash, expiresAt },
        select: { id: true, userId: true, expiresAt: true },
      });
      if (
        typeof session?.id !== 'string' ||
        !ID_PATTERN.test(session.id) ||
        session.userId !== userId ||
        !(session.expiresAt instanceof Date) ||
        session.expiresAt.getTime() !== expiresAt.getTime()
      ) {
        throw new Error('Invalid persisted authentication session.');
      }

      if (assuranceRepository) {
        const assuranceExpiresAt = new Date(
          Math.min(expiresAt.getTime(), now.getTime() + MAX_ASSURANCE_MS),
        );
        const inserted = await assuranceRepository.createVerifiedAssurance({
          userId,
          sessionId: session.id,
          verifiedAt: now,
          expiresAt: assuranceExpiresAt,
          now,
        });
        if (inserted !== true) throw new Error('MFA session assurance persistence failed.');
      }

      return session;
    },
  });
}
