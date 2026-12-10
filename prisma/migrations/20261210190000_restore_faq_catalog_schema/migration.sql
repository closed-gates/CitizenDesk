DO $$ BEGIN
  CREATE TYPE "ContentStatus" AS ENUM ('DRAFT', 'PUBLISHED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "FaqTopic" AS ENUM (
    'USING_CITIZENDESK',
    'DOCUMENTS_AND_CHECKLISTS',
    'FEES_AND_PAYMENTS',
    'APPLICATIONS_AND_REVIEWS',
    'APPOINTMENTS_AND_OFFICES',
    'SCAM_SHIELD_AND_COMPLAINTS',
    'GOVERNMENT_SERVICES'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "FaqEntry" (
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

CREATE TABLE IF NOT EXISTS "FormGuide" (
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

CREATE UNIQUE INDEX IF NOT EXISTS "FaqEntry_slug_key" ON "FaqEntry"("slug");
CREATE INDEX IF NOT EXISTS "FaqEntry_serviceSlug_status_idx" ON "FaqEntry"("serviceSlug", "status");
CREATE INDEX IF NOT EXISTS "FaqEntry_status_topic_sortOrder_idx" ON "FaqEntry"("status", "topic", "sortOrder");
CREATE UNIQUE INDEX IF NOT EXISTS "FormGuide_slug_key" ON "FormGuide"("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "FormGuide_serviceSlug_key" ON "FormGuide"("serviceSlug");
CREATE INDEX IF NOT EXISTS "FormGuide_status_updatedAt_idx" ON "FormGuide"("status", "updatedAt");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FaqEntry_serviceSlug_fkey') THEN
    ALTER TABLE "FaqEntry" ADD CONSTRAINT "FaqEntry_serviceSlug_fkey"
      FOREIGN KEY ("serviceSlug") REFERENCES "Service"("slug") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FormGuide_serviceSlug_fkey') THEN
    ALTER TABLE "FormGuide" ADD CONSTRAINT "FormGuide_serviceSlug_fkey"
      FOREIGN KEY ("serviceSlug") REFERENCES "Service"("slug") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
