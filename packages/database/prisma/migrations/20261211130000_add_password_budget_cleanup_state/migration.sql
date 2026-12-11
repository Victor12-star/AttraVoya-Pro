-- Singleton checkpoint for inactive password budget maintenance.
CREATE TABLE "PasswordBudgetCleanupState" (
    "id" INTEGER NOT NULL,
    "lastRunAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PasswordBudgetCleanupState_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PasswordBudgetCleanupState_singleton_check" CHECK ("id" = 1)
);
