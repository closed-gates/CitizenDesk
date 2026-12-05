ALTER TABLE "FeeSchedule" ADD CONSTRAINT "FeeSchedule_slug_fkey"
  FOREIGN KEY ("slug") REFERENCES "Service"("slug") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FeeSchedule" ALTER COLUMN "currency" DROP DEFAULT;
ALTER TABLE "FeeSchedule" ALTER COLUMN "youthPercent" DROP DEFAULT;
ALTER TABLE "FeeSchedule" ALTER COLUMN "youthUnder" DROP DEFAULT;
ALTER TABLE "FeeSchedule" ALTER COLUMN "seniorFrom" DROP DEFAULT;
ALTER TABLE "FeeSchedule" ALTER COLUMN "sample" DROP DEFAULT;

CREATE TABLE "FeeServiceSelection" (
  "userId" TEXT NOT NULL,
  "serviceSlug" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FeeServiceSelection_pkey" PRIMARY KEY ("userId", "serviceSlug")
);
ALTER TABLE "FeeServiceSelection" ADD CONSTRAINT "FeeServiceSelection_serviceSlug_fkey"
  FOREIGN KEY ("serviceSlug") REFERENCES "Service"("slug") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "FeeServiceSelection_serviceSlug_idx" ON "FeeServiceSelection"("serviceSlug");
