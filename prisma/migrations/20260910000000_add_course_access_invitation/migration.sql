-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "CourseAccessType" AS ENUM ('ADMIN_ACCESS', 'FREE', 'PAID_COURSE_INVITATION');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "CourseAccessInvitationStatus" AS ENUM ('PENDING', 'USED', 'EXPIRED', 'CANCELLED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "invitationId" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "CourseAccessInvitation" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "customerId" TEXT,
    "email" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "phone" TEXT,
    "location" TEXT,
    "courseId" TEXT NOT NULL,
    "accessType" "CourseAccessType" NOT NULL,
    "price" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "status" "CourseAccessInvitationStatus" NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3),
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CourseAccessInvitation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "CourseAccessInvitation_token_key" ON "CourseAccessInvitation"("token");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CourseAccessInvitation_email_idx" ON "CourseAccessInvitation"("email");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CourseAccessInvitation_token_idx" ON "CourseAccessInvitation"("token");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CourseAccessInvitation_courseId_idx" ON "CourseAccessInvitation"("courseId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CourseAccessInvitation_status_idx" ON "CourseAccessInvitation"("status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Payment_invitationId_idx" ON "Payment"("invitationId");

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "Payment" ADD CONSTRAINT "Payment_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "CourseAccessInvitation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "CourseAccessInvitation" ADD CONSTRAINT "CourseAccessInvitation_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "CourseAccessInvitation" ADD CONSTRAINT "CourseAccessInvitation_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
