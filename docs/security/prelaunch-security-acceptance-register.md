# Pre-launch security acceptance register

This register tracks known gaps during accelerated development. A green build is
not proof that the live authentication system enforces the new security policy.

## Release blockers

- Keep coordinated authentication inactive until all credential issuers, protected
  requests, role changes, session revocation and password mutations participate in
  the same enforcement protocol. Reject subject-only tokens at the new boundary.
- Design first-time privileged enrollment and emergency recovery without granting
  administrator privileges to password-only sessions. Test owner recovery with a
  disposable account before changing the actual owner.
- Complete client response compatibility, including trusted user profiles, mobile
  credential storage, enrollment prompts and session invalidation.
- Verify trusted proxy ingress and distributed admission. Evaluate shared source
  budgets, refresh-specific limits, reset token prechecks, resource exhaustion,
  timing differences and sanitized operational telemetry.
- Verify browser cross-site request protections, cookie configuration, token
  audience/issuer/algorithm restrictions, and authenticated request handling.
- Exercise real database-backed HTTP login, refresh, enrollment, recovery,
  authorization, concurrent revocation and session expiry paths.
- Approve dedicated keys, migration sequencing, maintenance scheduling, rollback,
  backup restoration and post-merge staging acceptance before production activation.
- Verify payment entitlement ownership and webhook authenticity, idempotency,
  subscription lifecycle, provider contracts and personal data minimization.
- Perform manual security assessment and address material findings before launch;
  independent penetration testing is recommended before commercial release.

## Development rules

Group related changes into reviewable batches and prepare independent features
without merging incompatible branches. Keep all five exact-head CI checks as a
minimum merge gate. Do not ignore a failed check or disable controls to gain speed.
Track remaining issues explicitly; critical defects must be addressed before the
affected feature is activated. Existing release and approval gates still apply.

See [MFA cutover gates](mfa-token-issuance-cutover-gates.md) for the detailed
authentication acceptance matrix. This register is not a completed audit.
