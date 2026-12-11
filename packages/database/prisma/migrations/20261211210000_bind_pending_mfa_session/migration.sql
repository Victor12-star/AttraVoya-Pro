-- Bind new coordinated pending enrollments to the initiating session.
-- Existing unbound pending records cannot be confirmed by the coordinator.
ALTER TABLE "MfaTotpCredential" ADD COLUMN "pendingSessionId" TEXT;
