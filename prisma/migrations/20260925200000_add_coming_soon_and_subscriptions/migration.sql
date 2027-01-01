-- AlterEnum
ALTER TYPE "CourseStatus" ADD VALUE IF NOT EXISTS 'COMING_SOON';

-- CreateTable
CREATE TABLE IF NOT EXISTS "CourseNotificationSubscription" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CourseNotificationSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "CourseNotificationSubscription_customerId_courseId_key" ON "CourseNotificationSubscription"("customerId", "courseId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CourseNotificationSubscription_customerId_idx" ON "CourseNotificationSubscription"("customerId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CourseNotificationSubscription_courseId_idx" ON "CourseNotificationSubscription"("courseId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CourseNotificationSubscription_createdAt_idx" ON "CourseNotificationSubscription"("createdAt");

-- AddForeignKey
ALTER TABLE "CourseNotificationSubscription" DROP CONSTRAINT IF EXISTS "CourseNotificationSubscription_customerId_fkey";
ALTER TABLE "CourseNotificationSubscription" ADD CONSTRAINT "CourseNotificationSubscription_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseNotificationSubscription" DROP CONSTRAINT IF EXISTS "CourseNotificationSubscription_courseId_fkey";
ALTER TABLE "CourseNotificationSubscription" ADD CONSTRAINT "CourseNotificationSubscription_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
