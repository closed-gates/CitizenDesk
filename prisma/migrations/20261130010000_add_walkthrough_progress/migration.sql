-- CreateTable
CREATE TABLE "WalkthroughProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "completedStepKeys" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WalkthroughProgress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WalkthroughProgress_userId_serviceId_key" ON "WalkthroughProgress"("userId", "serviceId");

-- AddForeignKey
ALTER TABLE "WalkthroughProgress" ADD CONSTRAINT "WalkthroughProgress_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;
