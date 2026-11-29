CREATE TABLE "FeeSchedule" (
  "slug" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'USD',
  "baseCents" INTEGER NOT NULL CHECK ("baseCents" >= 0),
  "expressCents" INTEGER NOT NULL CHECK ("expressCents" >= 0),
  "standardMin" INTEGER NOT NULL CHECK ("standardMin" > 0),
  "standardMax" INTEGER NOT NULL CHECK ("standardMax" >= "standardMin"),
  "expressMin" INTEGER NOT NULL CHECK ("expressMin" > 0),
  "expressMax" INTEGER NOT NULL CHECK ("expressMax" >= "expressMin"),
  "lateShortCents" INTEGER NOT NULL CHECK ("lateShortCents" >= 0),
  "lateLongCents" INTEGER NOT NULL CHECK ("lateLongCents" >= 0),
  "youthPercent" INTEGER NOT NULL DEFAULT 50 CHECK ("youthPercent" BETWEEN 0 AND 100),
  "youthUnder" INTEGER NOT NULL DEFAULT 18 CHECK ("youthUnder" >= 0),
  "seniorFrom" INTEGER NOT NULL DEFAULT 65 CHECK ("seniorFrom" >= "youthUnder"),
  "sample" BOOLEAN NOT NULL DEFAULT true
);
CREATE TABLE "FeeEstimate" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "serviceSlug" TEXT NOT NULL,
  "input" JSONB NOT NULL,
  "result" JSONB NOT NULL,
  "totalCents" INTEGER NOT NULL CHECK ("totalCents" >= 0),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "FeeEstimate_userId_createdAt_idx" ON "FeeEstimate"("userId", "createdAt");
