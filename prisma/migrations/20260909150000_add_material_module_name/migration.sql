-- AlterTable
ALTER TABLE "Material" ADD COLUMN IF NOT EXISTS "moduleName" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Material_moduleName_idx" ON "Material"("moduleName");
