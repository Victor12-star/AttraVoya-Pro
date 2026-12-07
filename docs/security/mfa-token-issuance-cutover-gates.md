# Privileged MFA: token issuance cutover and acceptance gates

Status: **design-only**. This document does not enable MFA, register an HTTP route, run a migration, create a credential, or change account behavior.

## Current implementation boundary (verified on `develop`)

- `apps/server/src/modules/auth/auth.service.js` issues a session, access token, and refresh token after password login. It rotates refresh credentials and issues access tokens again in `refresh()`.
- The existing administrator login uses the mobile login endpoint; protecting only the administration frontend is not sufficient.
- `mfa-pre-session-login-coordinator.js`, `mfa-login-completion-coordinator.js`, `mfa-refresh-assurance-policy.js`, and `mfa-account-lock-coordinator.js` are isolated, route-free helpers. Their decisions **do not currently prevent live token issuance**.
- A subject-only access JSON Web Token (JWT) does not by itself prove a live, unrevoked, multifactor-authenticated session.

**Non-negotiable invariant:** An account that currently requires privileged MFA must never obtain an administrator-usable bearer token or refresh token using only a password, whether via web login, mobile login, refresh, reset, or any alternate path.

## Gate 1: inventory every live credential issuer and protected route

Before changing production behavior, trace every caller of `createAuthService()`, `issueAccessToken()`, `createSession()`, and `rotateSession()`. Include ordinary login, mobile login, administrator login, password reset and recovery, existing refresh sessions, alternate sign-in methods, role changes, and authenticated administrator API requests. Record the endpoint, repository transaction, and enforcement owner for every path.

No UI-only gate, client-supplied role, JWT `mfa` flag, or challenge response is an authorization source.

## Gate 2: stage persistence and key management before code activation

Review and apply versioned Prisma changes to a disposable database first. Separately stage MFA factor, challenge, recovery, session-assurance, and revocation storage. Confirm encrypted factor secrets use a dedicated managed key, recovery codes are one-way hashed, and no secret or code enters logs or analytics. Check that rollback cannot silently re-enable a revoked session.

Do not apply a staging or production migration, force-enroll the owner, or change role assignments without explicit approval.

## Gate 3: protect all pre-session paths

1. Password authentication identifies the server-validated account without creating tokens or an `AuthSession`.
2. Retrieve current roles, account status, verification, and factor enrollment from PostgreSQL, never from request data.
3. Ordinary active verified travelers may follow the current password-only login flow; recheck current authorization at credential issuance.
4. A privileged account with active MFA receives a short-lived, opaque, rate-limited challenge only. Do not set session cookies or return access/refresh tokens yet.
5. Consume a valid time-based one-time password (TOTP) challenge exactly once, with atomic replay protection, then recheck current roles and enrollment.
6. Privileged accounts without a required active factor must enter a separately approved enrollment or recovery flow rather than a password-only administrator session. Avoid locking out the existing owner during rollout.

Completing a challenge returns verified **evidence**, not independent permission to issue a token.

## Gate 4: serialize final session and token issuance

A **final** server-side issuance transaction must use the same per-account PostgreSQL coordination protocol as revocation, refresh, and privilege mutations. All participating operations must acquire the lock in a consistent order.

Within that protected decision boundary, recheck account status, role membership, factor state, and trusted server-side MFA evidence; reject a revoked, expired, wrong-user, wrong-session, replayed, or stale proof. Atomically create or rotate the session, bind an assurance record to the exact session, and commit only when every required operation succeeds.

A successful conditional refresh update is not enough on its own: a later role removal or all-device revocation must also prevent administrator access. Design protected-request session-version or revocation enforcement, not merely refresh-token invalidation. Do not treat signing a JWT after a standalone authorization read as race-safe.

## Gate 5: staged acceptance matrix

- **Ordinary traveler login, mobile login, refresh, and reset:** Existing experience remains usable without unintended MFA prompts.
- **Privileged password-only login, including mobile:** Require a challenge or enrollment; never issue administrator-usable access or refresh tokens.
- **Valid challenge with current privilege:** Create at most one session after atomic single-use verification and final authorization.
- **Invalid, expired, future-dated, overlong, or replayed challenge:** Deny without issuing tokens or cookies.
- **Simultaneous completion attempts:** Allow at most one successful consumption and session.
- **Suspension, role removal, or factor disablement during challenge:** Deny at final issuance.
- **Password-only session promoted to privileged:** Do not inherit privileged access through refresh or an existing token.
- **MFA-assured refresh with wrong or revoked session or proof:** Deny even during concurrent refresh and logout.
- **Password change, recovery, and all-device logout:** Retain MFA requirements and revoke privileged access under the approved policy.
- **Database, encryption key, or audit dependency unavailable:** Fail closed for privileged issuance.
- **Existing owner before enrollment rollout:** Prevent unexpected lockout; test and approve the recovery path.
- **Administration UI and direct backend APIs:** Enforce the same server-side boundary rather than relying on cookies or UI controls.

## Release and approval gates

- First implement and test the integration behind an inactive, fail-closed deployment flag; do **not** make a flag that lets privileged password-only requests bypass required MFA.
- Validate a staging migration and key provisioning **separately** before any staging code activation.
- Require five exact-head pull-request Continuous Integration (CI) jobs, then five independent post-merge `develop` jobs.
- Test staging with a disposable privileged account before any real owner enrollment or role change.
- Obtain explicit approval before migrating staging or production, modifying owner credentials, enabling live MFA, deploying, or changing recovery policy.
- Maintain a documented rollback and emergency recovery path that does not issue privileged password-only tokens.

This document is a cutover checklist, **not a certification that privileged MFA is enforced by current live routes**.
