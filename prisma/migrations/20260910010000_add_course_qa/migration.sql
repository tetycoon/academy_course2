-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "QuestionStatus" AS ENUM ('OPEN', 'ANSWERED', 'CLOSED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "CourseQuestion" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "videoId" TEXT,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" "QuestionStatus" NOT NULL DEFAULT 'OPEN',
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CourseQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "CourseAnswer" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "customerId" TEXT,
    "adminId" TEXT,
    "body" TEXT NOT NULL,
    "isBestAnswer" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CourseAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CourseQuestion_courseId_idx" ON "CourseQuestion"("courseId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CourseQuestion_customerId_idx" ON "CourseQuestion"("customerId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CourseQuestion_videoId_idx" ON "CourseQuestion"("videoId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CourseQuestion_status_idx" ON "CourseQuestion"("status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CourseQuestion_isFeatured_idx" ON "CourseQuestion"("isFeatured");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CourseQuestion_createdAt_idx" ON "CourseQuestion"("createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CourseAnswer_questionId_idx" ON "CourseAnswer"("questionId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CourseAnswer_customerId_idx" ON "CourseAnswer"("customerId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CourseAnswer_adminId_idx" ON "CourseAnswer"("adminId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CourseAnswer_isBestAnswer_idx" ON "CourseAnswer"("isBestAnswer");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CourseAnswer_createdAt_idx" ON "CourseAnswer"("createdAt");

-- CreateIndex (Partial unique index ensuring at most one best answer per question)
CREATE UNIQUE INDEX IF NOT EXISTS "CourseAnswer_one_best_per_question_idx"
ON "CourseAnswer" ("questionId")
WHERE "isBestAnswer" = true;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "CourseQuestion" ADD CONSTRAINT "CourseQuestion_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "CourseQuestion" ADD CONSTRAINT "CourseQuestion_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "CourseQuestion" ADD CONSTRAINT "CourseQuestion_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "RecordedVideo"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "CourseAnswer" ADD CONSTRAINT "CourseAnswer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "CourseQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "CourseAnswer" ADD CONSTRAINT "CourseAnswer_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "CourseAnswer" ADD CONSTRAINT "CourseAnswer_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
