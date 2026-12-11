import { prisma } from '@attravoya/database';
import { ROLES } from '@attravoya/constants';
import { ConflictError, ValidationError } from '../../errors/app-error.js';
import { createMfaAccountLockCoordinator } from '../../security/mfa-account-lock-coordinator.js';

/** Opt-in coordination is reserved for inactive MFA integration testing. */
export function createAdminRoleRepository(database = prisma, { coordinateMfa = false } = {}) {
  const targetValidationMessage = 'The target must have an existing, active and verified account.';
  return {
    async ownerCredential(userId) {
      return database.user.findUnique({
        where: { id: userId },
        select: { passwordHash: true, status: true, emailVerifiedAt: true, deletedAt: true },
      });
    },

    async setAdminRole({ actorId, expectedPasswordHash, email, action }) {
      const targetIdentity = coordinateMfa
        ? await database.user.findUnique({ where: { email }, select: { id: true } })
        : null;
      if (coordinateMfa && !targetIdentity) {
        throw new ValidationError(targetValidationMessage);
      }

      const mutate = async (tx) => {
        // Prevent concurrent changes from racing and audit each effective mutation.
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(21473, 515)::text`;

        const actor = await tx.user.findUnique({
          where: { id: actorId },
          select: {
            id: true,
            passwordHash: true,
            status: true,
            deletedAt: true,
            roles: { select: { role: { select: { key: true } } } },
          },
        });
        if (
          !actor ||
          actor.status !== 'ACTIVE' ||
          actor.deletedAt ||
          actor.passwordHash !== expectedPasswordHash ||
          !actor.roles.some(({ role }) => role.key === ROLES.SUPER_ADMIN)
        ) {
          throw new ConflictError('Owner authorization has changed. Sign in again.');
        }

        const target = await tx.user.findUnique({
          where: { email },
          select: {
            id: true,
            emailVerifiedAt: true,
            status: true,
            deletedAt: true,
            roles: { select: { role: { select: { key: true } } } },
          },
        });
        if (!target || target.deletedAt || !target.emailVerifiedAt || target.status !== 'ACTIVE') {
          throw new ValidationError(targetValidationMessage);
        }
        if (coordinateMfa && target.id !== targetIdentity?.id) {
          throw new ConflictError('Target account identity has changed. Try again.');
        }
        if (
          target.id === actorId ||
          target.roles.some(({ role }) => role.key === ROLES.SUPER_ADMIN)
        ) {
          throw new ValidationError('Owner accounts cannot be modified through this control.');
        }

        const admin = await tx.role.findUnique({
          where: { key: ROLES.ADMIN },
          select: { id: true },
        });
        if (!admin) throw new ConflictError('Administrator role is not configured.');

        const assigned = target.roles.some(({ role }) => role.key === ROLES.ADMIN);
        if ((action === 'grant' && assigned) || (action === 'revoke' && !assigned)) {
          return { changed: false, role: ROLES.ADMIN, action };
        }

        if (action === 'grant') {
          await tx.userRole.create({ data: { userId: target.id, roleId: admin.id } });
        } else {
          await tx.userRole.delete({
            where: { userId_roleId: { userId: target.id, roleId: admin.id } },
          });
        }

        // Require a fresh login for either privilege elevation or revocation.
        const revokedAt = new Date();
        await tx.authSession.updateMany({
          where: { userId: target.id, revokedAt: null },
          data: { revokedAt },
        });
        if (coordinateMfa) {
          await tx.mfaSessionAssurance.updateMany({
            where: { userId: target.id, revokedAt: null },
            data: { revokedAt },
          });
          await tx.mfaChallenge.updateMany({
            where: { userId: target.id, consumedAt: null },
            data: { consumedAt: revokedAt },
          });
          await tx.mfaTotpCredential.deleteMany({
            where: { userId: target.id, enabledAt: null },
          });
        }

        await tx.adminAuditLog.create({
          data: {
            actorUserId: actorId,
            action: action === 'grant' ? 'ADMIN_ROLE_GRANTED' : 'ADMIN_ROLE_REVOKED',
            resourceType: 'USER',
            resourceId: target.id,
            metadata: { role: ROLES.ADMIN },
          },
        });
        return { changed: true, role: ROLES.ADMIN, action };
      };
      if (coordinateMfa && targetIdentity) {
        // Account lock first, then the existing global role lock. Read the
        // current actor and target only after both locks are held.
        const coordinator = createMfaAccountLockCoordinator({ prismaClient: database });
        return coordinator.withAccountLock(targetIdentity.id, mutate);
      }
      return database.$transaction(mutate, { isolationLevel: 'Serializable', timeout: 10000 });
    },
  };
}

export const adminRoleRepository = createAdminRoleRepository();
