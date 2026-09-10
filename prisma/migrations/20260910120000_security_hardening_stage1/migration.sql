-- Record the originating client on each auth session so device/session
-- tracking and admin session review have real data to show.
ALTER TABLE "AuthSession" ADD COLUMN "ipAddress" TEXT;

CREATE INDEX "AuthSession_revokedAt_idx" ON "AuthSession"("revokedAt");

-- Password authentication no longer exists anywhere in the product: admins sign
-- in with the same email-OTP flow as customers. These columns were unreferenced
-- by any source file and left stale hashes sitting in a live table.
ALTER TABLE "Admin" DROP COLUMN IF EXISTS "passwordHash";
ALTER TABLE "Admin" DROP COLUMN IF EXISTS "failedAttempts";
ALTER TABLE "Admin" DROP COLUMN IF EXISTS "lockedUntil";

-- Temporary, authentication-scoped IP blocks. Automatic blocks always carry an
-- expiry; only an admin can create a permanent one.
CREATE TABLE "BlockedIp" (
    "id" TEXT NOT NULL,
    "ipAddress" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "automatic" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdByEmail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlockedIp_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BlockedIp_ipAddress_key" ON "BlockedIp"("ipAddress");

CREATE INDEX "BlockedIp_expiresAt_idx" ON "BlockedIp"("expiresAt");

CREATE INDEX "BlockedIp_automatic_idx" ON "BlockedIp"("automatic");
