-- CreateEnum
CREATE TYPE "Rating" AS ENUM ('GENERAL', 'ADULT');

-- CreateTable
CREATE TABLE "Question" (
    "id" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "options" TEXT[],
    "rating" "Rating" NOT NULL DEFAULT 'GENERAL',
    "tags" TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Question_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Question_mode_rating_active_idx" ON "Question"("mode", "rating", "active");
