-- Durable, identity-keyed password attempt counters. No existing rows are changed.
CREATE TABLE "PasswordAttemptBudget" (
    "identityHash" TEXT NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL,
    CONSTRAINT "PasswordAttemptBudget_pkey" PRIMARY KEY ("identityHash"),
    CONSTRAINT "PasswordAttemptBudget_attempts_check" CHECK ("attempts" > 0),
    CONSTRAINT "PasswordAttemptBudget_identityHash_check" CHECK ("identityHash" ~ '^[0-9a-f]{64}$')
);

CREATE INDEX "PasswordAttemptBudget_windowStart_idx" ON "PasswordAttemptBudget"("windowStart");
