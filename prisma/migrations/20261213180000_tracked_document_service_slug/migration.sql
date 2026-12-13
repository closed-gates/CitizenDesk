-- AlterTable
ALTER TABLE "TrackedDocument" ADD COLUMN "serviceSlug" TEXT;

-- CreateIndex
CREATE INDEX "TrackedDocument_userId_serviceSlug_idx" ON "TrackedDocument"("userId", "serviceSlug");