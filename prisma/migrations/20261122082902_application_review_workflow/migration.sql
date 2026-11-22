/*
  Warnings:

  - You are about to drop the `ApplicationDraft` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "AfterApproval" AS ENUM ('OFFICE_VISIT', 'READY_BY_DATE');

-- DropTable
DROP TABLE "ApplicationDraft";

-- CreateTable
CREATE TABLE "Application" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "formSlug" TEXT NOT NULL,
    "values" JSONB NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'DRAFT',
    "department" TEXT,
    "assignedTo" TEXT,
    "submittedAt" TIMESTAMP(3),
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "nextSteps" TEXT,
    "afterApproval" "AfterApproval",
    "readyBy" DATE,
    "visitDate" DATE,
    "approvalNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Application_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Application_department_status_idx" ON "Application"("department", "status");

-- CreateIndex
CREATE INDEX "Application_assignedTo_status_idx" ON "Application"("assignedTo", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Application_userId_formSlug_key" ON "Application"("userId", "formSlug");
