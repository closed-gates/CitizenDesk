-- CreateEnum
CREATE TYPE "ContentStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "FaqTopic" AS ENUM ('USING_CITIZENDESK', 'DOCUMENTS_AND_CHECKLISTS', 'FEES_AND_PAYMENTS', 'APPLICATIONS_AND_REVIEWS', 'APPOINTMENTS_AND_OFFICES', 'SCAM_SHIELD_AND_COMPLAINTS', 'GOVERNMENT_SERVICES');

-- CreateTable
CREATE TABLE "FormGuide" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "serviceSlug" TEXT,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "blankFormUrl" TEXT,
    "blankFormLabel" TEXT NOT NULL DEFAULT '',
    "blankFormNote" TEXT NOT NULL DEFAULT '',
    "sourceAgency" TEXT NOT NULL DEFAULT '',
    "sourceUrl" TEXT,
    "formVersion" TEXT NOT NULL DEFAULT '',
    "lastReviewedAt" DATE,
    "sampleFields" JSONB NOT NULL DEFAULT '[]',
    "generalTips" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FormGuide_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FaqEntry" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "topic" "FaqTopic" NOT NULL DEFAULT 'USING_CITIZENDESK',
    "serviceSlug" TEXT,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "citizendeskPath" TEXT,
    "citizendeskLabel" TEXT NOT NULL DEFAULT '',
    "sourceAgency" TEXT NOT NULL DEFAULT '',
    "sourceUrl" TEXT,
    "lastReviewedAt" DATE,
    "dependsOnCircumstances" BOOLEAN NOT NULL DEFAULT false,
    "circumstanceNote" TEXT NOT NULL DEFAULT '',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FaqEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FormGuide_slug_key" ON "FormGuide"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "FormGuide_serviceSlug_key" ON "FormGuide"("serviceSlug");

-- CreateIndex
CREATE INDEX "FormGuide_status_updatedAt_idx" ON "FormGuide"("status", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "FaqEntry_slug_key" ON "FaqEntry"("slug");

-- CreateIndex
CREATE INDEX "FaqEntry_status_topic_sortOrder_idx" ON "FaqEntry"("status", "topic", "sortOrder");

-- CreateIndex
CREATE INDEX "FaqEntry_serviceSlug_status_idx" ON "FaqEntry"("serviceSlug", "status");

-- AddForeignKey
ALTER TABLE "FormGuide" ADD CONSTRAINT "FormGuide_serviceSlug_fkey" FOREIGN KEY ("serviceSlug") REFERENCES "Service"("slug") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FaqEntry" ADD CONSTRAINT "FaqEntry_serviceSlug_fkey" FOREIGN KEY ("serviceSlug") REFERENCES "Service"("slug") ON DELETE SET NULL ON UPDATE CASCADE;
