# Dedicated authentication keys (inactive)

The new authentication security services are not connected to the live routes.
Before activation, provision three independently generated cryptographically random
32-byte keys encoded as canonical unpadded base64url:

| Environment variable            | Purpose                         |
| ------------------------------- | ------------------------------- |
| `MFA_ENCRYPTION_KEY`            | Encrypt MFA factor secrets      |
| `PASSWORD_ATTEMPT_IDENTITY_KEY` | HMAC account attempt identities |
| `PASSWORD_SOURCE_IDENTITY_KEY`  | HMAC network source identities  |

Use a secure secret manager. Do not commit keys, paste them into issue trackers,
log them, or reuse JWT, cookie or existing data-encryption secrets. Every replica
in the same environment must use the same corresponding keys; staging and
production must use independently generated keys.

The inactive resolver checks encoding, length, obvious repeated-byte values
and known key reuse. It cannot prove randomness, generation independence,
correct provisioning or replica consistency.

Key rotation is a separate operational gate: replacing either identity key
changes the counter identifiers and may reset effective throttling. Replacing
the MFA encryption key can make existing enrolled factors unreadable. Do not
rotate keys until a coordinated migration, rollback and recovery procedure
has been tested. Do not enable live routes until the remaining security
acceptance gates have passed.
