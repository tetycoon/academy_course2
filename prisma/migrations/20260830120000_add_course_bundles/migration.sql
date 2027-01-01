-- DropForeignKey
ALTER TABLE "Payment" DROP CONSTRAINT "Payment_courseId_fkey";

-- DropForeignKey
ALTER TABLE "Payment" DROP CONSTRAINT "Payment_planId_fkey";

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "bundleId" TEXT,
ALTER COLUMN "courseId" DROP NOT NULL,
ALTER COLUMN "planId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "CourseBundle" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "banner" TEXT,
    "originalPrice" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "offerPrice" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" "CourseStatus" NOT NULL DEFAULT 'DRAFT',
    "validity" INTEGER,
    "features" JSONB,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CourseBundle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CourseBundleItem" (
    "id" TEXT NOT NULL,
    "bundleId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CourseBundleItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BundlePaymentEnrollment" (
    "id" TEXT NOT NULL,
    "bundleId" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BundlePaymentEnrollment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CourseBundle_slug_key" ON "CourseBundle"("slug");

-- CreateIndex
CREATE INDEX "CourseBundle_status_idx" ON "CourseBundle"("status");

-- CreateIndex
CREATE INDEX "CourseBundle_slug_idx" ON "CourseBundle"("slug");

-- CreateIndex
CREATE INDEX "CourseBundle_createdAt_idx" ON "CourseBundle"("createdAt");

-- CreateIndex
CREATE INDEX "CourseBundleItem_bundleId_idx" ON "CourseBundleItem"("bundleId");

-- CreateIndex
CREATE INDEX "CourseBundleItem_courseId_idx" ON "CourseBundleItem"("courseId");

-- CreateIndex
CREATE INDEX "CourseBundleItem_planId_idx" ON "CourseBundleItem"("planId");

-- CreateIndex
CREATE UNIQUE INDEX "CourseBundleItem_bundleId_courseId_key" ON "CourseBundleItem"("bundleId", "courseId");

-- CreateIndex
CREATE INDEX "BundlePaymentEnrollment_bundleId_idx" ON "BundlePaymentEnrollment"("bundleId");

-- CreateIndex
CREATE INDEX "BundlePaymentEnrollment_paymentId_idx" ON "BundlePaymentEnrollment"("paymentId");

-- CreateIndex
CREATE INDEX "BundlePaymentEnrollment_customerId_idx" ON "BundlePaymentEnrollment"("customerId");

-- CreateIndex
CREATE INDEX "BundlePaymentEnrollment_enrollmentId_idx" ON "BundlePaymentEnrollment"("enrollmentId");

-- CreateIndex
CREATE UNIQUE INDEX "BundlePaymentEnrollment_paymentId_courseId_key" ON "BundlePaymentEnrollment"("paymentId", "courseId");

-- CreateIndex
CREATE INDEX "Payment_bundleId_idx" ON "Payment"("bundleId");

-- AddForeignKey
ALTER TABLE "CourseBundleItem" ADD CONSTRAINT "CourseBundleItem_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "CourseBundle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseBundleItem" ADD CONSTRAINT "CourseBundleItem_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseBundleItem" ADD CONSTRAINT "CourseBundleItem_planId_fkey" FOREIGN KEY ("planId") REFERENCES "CoursePlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BundlePaymentEnrollment" ADD CONSTRAINT "BundlePaymentEnrollment_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "CourseBundle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BundlePaymentEnrollment" ADD CONSTRAINT "BundlePaymentEnrollment_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BundlePaymentEnrollment" ADD CONSTRAINT "BundlePaymentEnrollment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BundlePaymentEnrollment" ADD CONSTRAINT "BundlePaymentEnrollment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BundlePaymentEnrollment" ADD CONSTRAINT "BundlePaymentEnrollment_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "Enrollment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_planId_fkey" FOREIGN KEY ("planId") REFERENCES "CoursePlan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "CourseBundle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

