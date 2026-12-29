BEGIN;

-- Set strict transaction-scoped lock timeout to prevent queueing behind active transactions
SET LOCAL lock_timeout = '3s';

-- CreateEnum (idempotent guard)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'StreamVideoStatus') THEN
        CREATE TYPE "StreamVideoStatus" AS ENUM ('PENDING', 'PROCESSING', 'READY', 'FAILED');
    END IF;
END $$;

-- AlterTable RecordedVideo (nullable / defaulted columns for backward compatibility; R2 remains untouched)
ALTER TABLE "RecordedVideo" ADD COLUMN IF NOT EXISTS "streamUid" TEXT;
ALTER TABLE "RecordedVideo" ADD COLUMN IF NOT EXISTS "streamStatus" "StreamVideoStatus";
ALTER TABLE "RecordedVideo" ADD COLUMN IF NOT EXISTS "streamPlaybackEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "RecordedVideo" ADD COLUMN IF NOT EXISTS "streamDurationSec" DOUBLE PRECISION;
ALTER TABLE "RecordedVideo" ADD COLUMN IF NOT EXISTS "streamError" TEXT;
ALTER TABLE "RecordedVideo" ADD COLUMN IF NOT EXISTS "streamMigratedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "RecordedVideo_streamUid_key" ON "RecordedVideo"("streamUid");

COMMIT;
