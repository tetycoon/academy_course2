ALTER TABLE "RecordedVideo" ADD COLUMN "r2ObjectKey" TEXT;
ALTER TABLE "RecordedVideo" ADD COLUMN "uploadStatus" TEXT NOT NULL DEFAULT 'READY';
CREATE UNIQUE INDEX "RecordedVideo_r2ObjectKey_key" ON "RecordedVideo"("r2ObjectKey");
ALTER TABLE "Material" ADD COLUMN "r2ObjectKey" TEXT;
ALTER TABLE "Material" ADD COLUMN "uploadStatus" TEXT NOT NULL DEFAULT 'READY';
CREATE UNIQUE INDEX "Material_r2ObjectKey_key" ON "Material"("r2ObjectKey");
