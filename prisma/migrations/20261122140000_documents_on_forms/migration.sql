-- DropForeignKey
ALTER TABLE "DocumentRequirement" DROP CONSTRAINT "DocumentRequirement_serviceId_fkey";

-- AlterTable
ALTER TABLE "Service" DROP COLUMN "questions";

-- DropTable
DROP TABLE "DocumentRequirement";

-- CreateTable
CREATE TABLE "ApplicationDocument" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "documentKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApplicationDocument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ApplicationDocument_storageKey_key" ON "ApplicationDocument"("storageKey");

-- CreateIndex
CREATE UNIQUE INDEX "ApplicationDocument_applicationId_documentKey_key" ON "ApplicationDocument"("applicationId", "documentKey");

-- AddForeignKey
ALTER TABLE "ApplicationDocument" ADD CONSTRAINT "ApplicationDocument_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Saved checklists stored answers to the old checklist questions; the questions now come from the
-- application forms with different keys, so old answers cannot be read. Citizens re-answer.
DELETE FROM "SavedChecklist";
