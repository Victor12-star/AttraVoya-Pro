CREATE TABLE "MfaEnrollmentBudget" (
    "userId" TEXT NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "prepareAttempts" INTEGER NOT NULL,
    "confirmAttempts" INTEGER NOT NULL,
    CONSTRAINT "MfaEnrollmentBudget_pkey" PRIMARY KEY ("userId"),
    CONSTRAINT "MfaEnrollmentBudget_attempts_check" CHECK (
        "prepareAttempts" BETWEEN 0 AND 5 AND "confirmAttempts" BETWEEN 0 AND 5
    ),
    CONSTRAINT "MfaEnrollmentBudget_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "MfaEnrollmentBudget_windowStart_idx" ON "MfaEnrollmentBudget"("windowStart");
