-- Adds brute-force protection to the Admin table: track consecutive failed
-- password attempts and a lockout timestamp after 5 failures (15 minutes).
ALTER TABLE "Admin" ADD COLUMN "failedAttempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Admin" ADD COLUMN "lockedUntil" TIMESTAMP(3);
