CREATE TABLE "PrerequisitePlan" (
  "slug" TEXT NOT NULL,
  "questions" JSONB NOT NULL,
  CONSTRAINT "PrerequisitePlan_pkey" PRIMARY KEY ("slug")
);

ALTER TABLE "PrerequisitePlan" ADD CONSTRAINT "PrerequisitePlan_slug_fkey"
  FOREIGN KEY ("slug") REFERENCES "Service"("slug") ON DELETE CASCADE ON UPDATE CASCADE;
