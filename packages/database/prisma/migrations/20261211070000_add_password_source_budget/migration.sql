-- Durable, source-keyed password attempt counters. No existing rows are changed.
CREATE TABLE "PasswordSourceBudget" (
    "identityHash" TEXT NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL,
    CONSTRAINT "PasswordSourceBudget_pkey" PRIMARY KEY ("identityHash"),
    CONSTRAINT "PasswordSourceBudget_attempts_check" CHECK ("attempts" > 0),
    CONSTRAINT "PasswordSourceBudget_identityHash_check" CHECK ("identityHash" ~ '^[0-9a-f]{64}$')
);

CREATE INDEX "PasswordSourceBudget_windowStart_idx" ON "PasswordSourceBudget"("windowStart");
