CREATE TABLE "CitizenQuestion" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "question" TEXT NOT NULL,
  "answer" TEXT,
  "answeredBy" TEXT,
  "answeredAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CitizenQuestion_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CitizenQuestion_userId_createdAt_idx" ON "CitizenQuestion"("userId", "createdAt");
CREATE INDEX "CitizenQuestion_answeredAt_createdAt_idx" ON "CitizenQuestion"("answeredAt", "createdAt");
