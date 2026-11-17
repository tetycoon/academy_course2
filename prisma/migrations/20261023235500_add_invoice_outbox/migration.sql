BEGIN;

-- Set strict transaction-scoped lock timeout to prevent queueing behind active checkout transactions
SET LOCAL lock_timeout = '3s';

-- CreateEnum (idempotent guard prevents collision if type already created)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'OutboxStatus') THEN
        CREATE TYPE "OutboxStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'HELD_FOR_REVIEW');
    END IF;
END $$;

-- AlterTable Payment (nullable columns for non-breaking backward compatibility)
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "invoiceNumber" TEXT;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "invoiceUrl" TEXT;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "invoiceIssuedAt" TIMESTAMP(3);
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "customerGstin" TEXT;

-- CreateTable InvoiceOutbox
CREATE TABLE IF NOT EXISTS "InvoiceOutbox" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "razorpayPayId" TEXT NOT NULL,
    "razorpayOrdId" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerEmail" TEXT NOT NULL,
    "customerMobile" TEXT,
    "billingState" TEXT,
    "customerGstin" TEXT,
    "courseTitle" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "status" "OutboxStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvoiceOutbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "InvoiceOutbox_paymentId_key" ON "InvoiceOutbox"("paymentId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "InvoiceOutbox_status_nextAttemptAt_idx" ON "InvoiceOutbox"("status", "nextAttemptAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "InvoiceOutbox_razorpayPayId_idx" ON "InvoiceOutbox"("razorpayPayId");

-- AddForeignKey (ON DELETE RESTRICT preserves statutory audit trail)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'InvoiceOutbox_paymentId_fkey'
    ) THEN
        ALTER TABLE "InvoiceOutbox" ADD CONSTRAINT "InvoiceOutbox_paymentId_fkey" 
            FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

COMMIT;
