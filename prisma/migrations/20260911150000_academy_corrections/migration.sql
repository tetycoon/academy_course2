-- Academy Website Correction — schema changes
--
-- Every addition here is written to be safe on a live database with existing
-- customers, enrollments and certificates. Nothing below can strand a paying
-- student or change an amount already charged.

-- ---------------------------------------------------------------------------
-- Customer: country + dialling code
--
-- PostgreSQL backfills existing rows when a DEFAULT is supplied, so every
-- current account becomes "IN". That is deliberate: all of them registered
-- through an India-only phone rule, and this column decides whether a
-- convenience fee applies — any other default would start overcharging them.
-- ---------------------------------------------------------------------------
ALTER TABLE "Customer" ADD COLUMN "countryCode" TEXT;
ALTER TABLE "Customer" ADD COLUMN "country" TEXT DEFAULT 'IN';

-- Existing Indian numbers are stored without a dialling code; make it explicit.
UPDATE "Customer" SET "countryCode" = '+91' WHERE "mobile" IS NOT NULL AND "countryCode" IS NULL;

-- ---------------------------------------------------------------------------
-- CoursePlan: convenience fee for customers outside India (0 = none)
-- ---------------------------------------------------------------------------
ALTER TABLE "CoursePlan" ADD COLUMN "conventionalFee" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------------
-- Certificate: freeze the printed name at issue time
--
-- Added nullable, backfilled from the customer's current name, then made NOT
-- NULL. Without the backfill every certificate already issued would lose its
-- name; doing it in this order means no row is ever momentarily invalid.
-- ---------------------------------------------------------------------------
ALTER TABLE "Certificate" ADD COLUMN "studentName" TEXT;

UPDATE "Certificate" c
SET "studentName" = cu."name"
FROM "Customer" cu
WHERE c."customerId" = cu."id" AND c."studentName" IS NULL;

-- Any certificate whose customer row is somehow missing still needs a value.
UPDATE "Certificate" SET "studentName" = 'Student' WHERE "studentName" IS NULL;

ALTER TABLE "Certificate" ALTER COLUMN "studentName" SET NOT NULL;

-- ---------------------------------------------------------------------------
-- Enrollment: device the course was completed on
--
-- Left NULL for every existing enrollment. NULL means "not yet bound" and is
-- treated as allowed, so students who completed a course before this feature
-- existed keep the lifetime access they paid for and are bound to whichever
-- device they next use.
-- ---------------------------------------------------------------------------
ALTER TABLE "Enrollment" ADD COLUMN "completionDeviceId" TEXT;

-- ---------------------------------------------------------------------------
-- Device trust
-- ---------------------------------------------------------------------------
CREATE TYPE "DeviceAccessRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

CREATE TABLE "TrustedDevice" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "label" TEXT,
    "userAgent" TEXT,
    "lastSeenIp" TEXT,
    "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrustedDevice_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TrustedDevice_customerId_deviceId_key" ON "TrustedDevice"("customerId", "deviceId");
CREATE INDEX "TrustedDevice_customerId_idx" ON "TrustedDevice"("customerId");
CREATE INDEX "TrustedDevice_lastSeenAt_idx" ON "TrustedDevice"("lastSeenAt");

ALTER TABLE "TrustedDevice" ADD CONSTRAINT "TrustedDevice_customerId_fkey"
    FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "DeviceAccessRequest" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "requestedDevice" TEXT NOT NULL,
    "requestedAgent" TEXT,
    "currentDevice" TEXT,
    "status" "DeviceAccessRequestStatus" NOT NULL DEFAULT 'PENDING',
    "decidedByEmail" TEXT,
    "decidedAt" TIMESTAMP(3),
    "decisionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeviceAccessRequest_pkey" PRIMARY KEY ("id")
);

-- One open request per enrollment + device, so a student tapping the button
-- repeatedly cannot flood the support queue with duplicates.
CREATE UNIQUE INDEX "DeviceAccessRequest_enrollmentId_requestedDevice_status_key"
    ON "DeviceAccessRequest"("enrollmentId", "requestedDevice", "status");
CREATE INDEX "DeviceAccessRequest_status_idx" ON "DeviceAccessRequest"("status");
CREATE INDEX "DeviceAccessRequest_customerId_idx" ON "DeviceAccessRequest"("customerId");
CREATE INDEX "DeviceAccessRequest_createdAt_idx" ON "DeviceAccessRequest"("createdAt");

ALTER TABLE "DeviceAccessRequest" ADD CONSTRAINT "DeviceAccessRequest_customerId_fkey"
    FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeviceAccessRequest" ADD CONSTRAINT "DeviceAccessRequest_enrollmentId_fkey"
    FOREIGN KEY ("enrollmentId") REFERENCES "Enrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
