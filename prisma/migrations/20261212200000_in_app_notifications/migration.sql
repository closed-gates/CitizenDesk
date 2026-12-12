-- CreateTable
CREATE TABLE "InAppNotification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "eventKey" TEXT NOT NULL,
    "notificationType" TEXT NOT NULL,
    "sourceKind" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "href" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InAppNotification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InAppNotification_userId_dueAt_createdAt_idx" ON "InAppNotification"("userId", "dueAt", "createdAt");

-- CreateIndex
CREATE INDEX "InAppNotification_userId_readAt_dueAt_idx" ON "InAppNotification"("userId", "readAt", "dueAt");

-- CreateIndex
CREATE UNIQUE INDEX "InAppNotification_userId_eventKey_key" ON "InAppNotification"("userId", "eventKey");
