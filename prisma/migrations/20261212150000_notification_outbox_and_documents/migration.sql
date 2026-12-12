-- CreateEnum
CREATE TYPE "TrackedDocumentType" AS ENUM ('VEHICLE_FITNESS', 'TRADE_LICENCE', 'PASSPORT', 'CUSTOM');

-- CreateEnum
CREATE TYPE "TrackedDocumentStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'RENEWED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "NotificationChannelKind" AS ENUM ('EMAIL', 'PUSH');

-- CreateEnum
CREATE TYPE "NotificationDeliveryStatus" AS ENUM ('PENDING', 'SENDING', 'SENT', 'DELIVERED', 'BOUNCED', 'FAILED', 'SKIPPED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "EmailTemplateKey" AS ENUM ('FORM_ACCEPTED', 'PAYMENT_SUCCESSFUL', 'APPOINTMENT_CONFIRMED', 'APPOINTMENT_RESCHEDULED', 'APPOINTMENT_CANCELLED', 'APPOINTMENT_REMINDER_24H', 'APPOINTMENT_REMINDER_2H', 'DOCUMENT_EXPIRY_FALLBACK');

-- CreateTable
CREATE TABLE "TrackedDocument" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "TrackedDocumentType" NOT NULL,
    "title" TEXT NOT NULL,
    "referenceMasked" TEXT NOT NULL,
    "referenceHash" TEXT NOT NULL,
    "issueOn" DATE NOT NULL,
    "expiryOn" DATE NOT NULL,
    "status" "TrackedDocumentStatus" NOT NULL DEFAULT 'ACTIVE',
    "cycleId" TEXT NOT NULL,
    "renewedFromId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrackedDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationPreference" (
    "userId" TEXT NOT NULL,
    "pushEnabled" BOOLEAN NOT NULL DEFAULT true,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Dhaka',
    "sendHour" INTEGER NOT NULL DEFAULT 9,
    "quietStartMinute" INTEGER,
    "quietEndMinute" INTEGER,
    "emailExpiryFallback" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "PushSubscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationOutbox" (
    "id" TEXT NOT NULL,
    "uniqueKey" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "channel" "NotificationChannelKind" NOT NULL,
    "notificationType" TEXT NOT NULL,
    "sourceKind" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "cycleId" TEXT,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "NotificationDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedAt" TIMESTAMP(3),
    "lockedBy" TEXT,
    "lastError" TEXT,
    "providerMessageId" TEXT,
    "templateKey" "EmailTemplateKey",
    "templateVersionId" TEXT,
    "renderedSubject" TEXT,
    "renderedHtml" TEXT,
    "renderedText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationOutbox_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationDeliveryLog" (
    "id" TEXT NOT NULL,
    "outboxId" TEXT NOT NULL,
    "status" "NotificationDeliveryStatus" NOT NULL,
    "detail" TEXT,
    "providerEventId" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificationDeliveryLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailSuppression" (
    "email" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailSuppression_pkey" PRIMARY KEY ("email")
);

-- CreateTable
CREATE TABLE "EmailTemplate" (
    "key" "EmailTemplateKey" NOT NULL,
    "subject" TEXT NOT NULL,
    "bodyHtml" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT,
    "updateToken" TEXT NOT NULL,

    CONSTRAINT "EmailTemplate_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "EmailTemplateVersion" (
    "id" TEXT NOT NULL,
    "key" "EmailTemplateKey" NOT NULL,
    "version" INTEGER NOT NULL,
    "subject" TEXT NOT NULL,
    "bodyHtml" TEXT NOT NULL,
    "changedBy" TEXT NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,

    CONSTRAINT "EmailTemplateVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationJobRun" (
    "id" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "claimed" INTEGER NOT NULL DEFAULT 0,
    "sent" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,
    "detail" TEXT,

    CONSTRAINT "NotificationJobRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TrackedDocument_userId_status_idx" ON "TrackedDocument"("userId", "status");

-- CreateIndex
CREATE INDEX "TrackedDocument_expiryOn_status_idx" ON "TrackedDocument"("expiryOn", "status");

-- CreateIndex
CREATE INDEX "TrackedDocument_cycleId_idx" ON "TrackedDocument"("cycleId");

-- CreateIndex
CREATE INDEX "TrackedDocument_userId_referenceHash_idx" ON "TrackedDocument"("userId", "referenceHash");

-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");

-- CreateIndex
CREATE INDEX "PushSubscription_userId_idx" ON "PushSubscription"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationOutbox_uniqueKey_key" ON "NotificationOutbox"("uniqueKey");

-- CreateIndex
CREATE INDEX "NotificationOutbox_status_nextAttemptAt_dueAt_idx" ON "NotificationOutbox"("status", "nextAttemptAt", "dueAt");

-- CreateIndex
CREATE INDEX "NotificationOutbox_userId_createdAt_idx" ON "NotificationOutbox"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "NotificationOutbox_cycleId_status_idx" ON "NotificationOutbox"("cycleId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationDeliveryLog_providerEventId_key" ON "NotificationDeliveryLog"("providerEventId");

-- CreateIndex
CREATE INDEX "NotificationDeliveryLog_outboxId_at_idx" ON "NotificationDeliveryLog"("outboxId", "at");

-- CreateIndex
CREATE UNIQUE INDEX "EmailTemplateVersion_key_version_key" ON "EmailTemplateVersion"("key", "version");

-- AddForeignKey
ALTER TABLE "NotificationDeliveryLog" ADD CONSTRAINT "NotificationDeliveryLog_outboxId_fkey" FOREIGN KEY ("outboxId") REFERENCES "NotificationOutbox"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailTemplateVersion" ADD CONSTRAINT "EmailTemplateVersion_key_fkey" FOREIGN KEY ("key") REFERENCES "EmailTemplate"("key") ON DELETE CASCADE ON UPDATE CASCADE;
