# Privileged MFA live route inventory

Reviewed baseline: `8fd24d4e8fdb52ea7111c06bf3cce7e08474a9cb`. This inventory is a cutover preparation artifact, not activation or proof of live MFA enforcement.

## Credential and session paths

All auth routes below are registered under the API auth prefix in app.js. The web and mobile controllers share auth.service.js and auth.repository.js.

| Route                                                                 | Current service or persistence boundary                | Required cutover                                                         |
| --------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------ |
| POST /login and /mobile/login                                         | login; createSession; issueAccessToken(auth)           | Pre-session challenge, locked issuance, session-bound signed claims      |
| POST /refresh and /mobile/refresh                                     | refresh; rotateSession; issueAccessToken(session.auth) | Locked rotation, current role and assurance checks, session-bound claims |
| POST /logout and /mobile/logout                                       | logout; revokeSessionByRefreshHash                     | Coordinate revocation with assurance and issuance                        |
| GET /sessions                                                         | Authenticated session listing                          | Current session identity                                                 |
| DELETE /sessions                                                      | revokeAllSessions; revokeAllActiveSessionsForUser      | Shared account lock and assurance revocation                             |
| DELETE /sessions/:sessionId                                           | revokeSession; revokeOwnedSession                      | Ownership and coordinated revocation                                     |
| POST /change-password                                                 | changePasswordAndRevokeSessions                        | Shared lock, password recheck, assurance and session revocation          |
| POST /reset-password                                                  | resetPasswordByTokenHash                               | Atomic reset claim and coordinated session revocation                    |
| POST /register, /verify-email, /resend-verification, /forgot-password | Account and email token workflows                      | Confirm no alternate access credential issuance                          |

The current auth.routes.js signer emits subject-only claims. app.js registers Fastify JWT issuer, audience and expiration validation and decorates authenticate and authorize with the existing hooks. The new privileged hook is not registered.

## Explicit privileged routes inspected

Paths below are relative to each module's registered prefix.

| Module                     | Method and path                              | Current authorization    |
| -------------------------- | -------------------------------------------- | ------------------------ |
| users                      | GET /admin-directory                         | SUPER_ADMIN, USERS_READ  |
| users                      | GET /admin-invitations                       | SUPER_ADMIN, ROLES_WRITE |
| users                      | POST /admin-invitations                      | SUPER_ADMIN, ROLES_WRITE |
| users                      | POST /admin-invitations/:invitationId/revoke | SUPER_ADMIN, ROLES_WRITE |
| users                      | POST /admin-role                             | SUPER_ADMIN, ROLES_WRITE |
| analytics                  | GET /users                                   | ADMIN, ANALYTICS_READ    |
| operations/service-metrics | GET /                                        | ADMIN                    |

Keep existing role and permission checks when adding session-bound assurance. A privileged authentication hook is not a replacement for endpoint authorization. Sensitive mutations require transaction-level authorization where applicable.

## Remaining inventory and acceptance work

- Inspect every remaining registered route and indirect permission check, including traveler endpoints usable by privileged accounts.
- Trace administrator frontend login and refresh callers, account deletion, invitation acceptance, password authentication races, factor changes and recovery.
- Confirm all token issuers and session mutation callers across the repository, including scripts and alternate entry points.
- Payment provider webhooks use their own signature verification and are not user MFA endpoints; authenticated checkout remains subject to the applicable account policy.
- Register no live hook until coordinated issuance, revocation, recovery and disposable-account acceptance tests are ready.

This is a partial inventory of inspected source paths. It does not close gate 1 of mfa-token-issuance-cutover-gates.md. No live behavior, migration, account or deployment changes are included.
