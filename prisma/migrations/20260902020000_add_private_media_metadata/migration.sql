-- Metadata persisted at initiation is verified against the private R2 object
-- before a media record can become READY.
ALTER TABLE "RecordedVideo" ADD COLUMN "uploadMimeType" TEXT;
ALTER TABLE "RecordedVideo" ADD COLUMN "fileSize" INTEGER;

ALTER TABLE "Material" ADD COLUMN "uploadMimeType" TEXT;
