CREATE TYPE "ProductInterestType" AS ENUM ('COURSE', 'BUNDLE');
CREATE TABLE "CustomerRegistrationInterest" (
  "id" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "productType" "ProductInterestType" NOT NULL,
  "selectedCourseId" TEXT,
  "selectedBundleId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CustomerRegistrationInterest_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CustomerRegistrationInterest_customerId_key" ON "CustomerRegistrationInterest"("customerId");
CREATE INDEX "CustomerRegistrationInterest_productType_idx" ON "CustomerRegistrationInterest"("productType");
CREATE INDEX "CustomerRegistrationInterest_selectedCourseId_idx" ON "CustomerRegistrationInterest"("selectedCourseId");
CREATE INDEX "CustomerRegistrationInterest_selectedBundleId_idx" ON "CustomerRegistrationInterest"("selectedBundleId");
ALTER TABLE "CustomerRegistrationInterest" ADD CONSTRAINT "CustomerRegistrationInterest_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CustomerRegistrationInterest" ADD CONSTRAINT "CustomerRegistrationInterest_selectedCourseId_fkey" FOREIGN KEY ("selectedCourseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CustomerRegistrationInterest" ADD CONSTRAINT "CustomerRegistrationInterest_selectedBundleId_fkey" FOREIGN KEY ("selectedBundleId") REFERENCES "CourseBundle"("id") ON DELETE SET NULL ON UPDATE CASCADE;
