-- AlterTable
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "idempotencyKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Notification_customerId_idempotencyKey_key" ON "Notification"("customerId", "idempotencyKey");
