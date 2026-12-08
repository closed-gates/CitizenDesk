-- CreateEnum
CREATE TYPE "ScamReportStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "DomainLookupVerdict" AS ENUM ('VERIFIED', 'SCAM');

-- CreateEnum
CREATE TYPE "ComplaintCategory" AS ENUM ('FAKE_WEBSITE', 'UNOFFICIAL_AGENT', 'BRIBE_DEMAND', 'OVERCHARGING', 'SERVICE_DELAY', 'STAFF_MISCONDUCT', 'OTHER');

-- CreateEnum
CREATE TYPE "ComplaintStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'INFO_REQUESTED', 'RESOLVED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "ComplaintRoute" AS ENUM ('OFFICE', 'DEPARTMENT_GRIEVANCE', 'ADMIN');

-- CreateTable
CREATE TABLE "OfficialDomain" (
    "id" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "includesSubdomains" BOOLEAN NOT NULL DEFAULT false,
    "department" TEXT NOT NULL,
    "serviceSlug" TEXT,
    "lastVerifiedAt" TIMESTAMP(3) NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OfficialDomain_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OfficialContact" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "serviceSlug" TEXT,
    "label" TEXT NOT NULL DEFAULT '',
    "lastVerifiedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OfficialContact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScamWatchlistEntry" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "sourceReportId" TEXT,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScamWatchlistEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScamReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "ScamReportStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScamReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DomainLookupLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "input" TEXT NOT NULL,
    "normalized" TEXT NOT NULL,
    "verdict" "DomainLookupVerdict" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DomainLookupLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Complaint" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "category" "ComplaintCategory" NOT NULL,
    "serviceSlug" TEXT,
    "officeId" TEXT,
    "incidentOn" DATE NOT NULL,
    "description" TEXT NOT NULL,
    "amountCents" INTEGER,
    "anonymous" BOOLEAN NOT NULL DEFAULT false,
    "status" "ComplaintStatus" NOT NULL DEFAULT 'SUBMITTED',
    "route" "ComplaintRoute" NOT NULL,
    "routedOfficeId" TEXT,
    "letterEn" TEXT NOT NULL DEFAULT '',
    "letterBn" TEXT NOT NULL DEFAULT '',
    "statusNote" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Complaint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ComplaintEvidence" (
    "id" TEXT NOT NULL,
    "complaintId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "url" TEXT,
    "fileName" TEXT,
    "contentType" TEXT,
    "size" INTEGER,
    "storageKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ComplaintEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ComplaintEvent" (
    "id" TEXT NOT NULL,
    "complaintId" TEXT NOT NULL,
    "fromStatus" "ComplaintStatus",
    "toStatus" "ComplaintStatus" NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ComplaintEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GrievanceOffice" (
    "department" TEXT NOT NULL,
    "officeId" TEXT NOT NULL,

    CONSTRAINT "GrievanceOffice_pkey" PRIMARY KEY ("department")
);

-- CreateTable
CREATE TABLE "ComplaintSequence" (
    "year" INTEGER NOT NULL,
    "last" INTEGER NOT NULL,

    CONSTRAINT "ComplaintSequence_pkey" PRIMARY KEY ("year")
);

-- CreateIndex
CREATE UNIQUE INDEX "OfficialDomain_domain_key" ON "OfficialDomain"("domain");

-- CreateIndex
CREATE INDEX "OfficialDomain_department_idx" ON "OfficialDomain"("department");

-- CreateIndex
CREATE INDEX "OfficialContact_department_idx" ON "OfficialContact"("department");

-- CreateIndex
CREATE UNIQUE INDEX "OfficialContact_kind_value_key" ON "OfficialContact"("kind", "value");

-- CreateIndex
CREATE UNIQUE INDEX "ScamWatchlistEntry_kind_value_key" ON "ScamWatchlistEntry"("kind", "value");

-- CreateIndex
CREATE INDEX "ScamReport_status_createdAt_idx" ON "ScamReport"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ScamReport_userId_createdAt_idx" ON "ScamReport"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "DomainLookupLog_userId_createdAt_idx" ON "DomainLookupLog"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Complaint_reference_key" ON "Complaint"("reference");

-- CreateIndex
CREATE INDEX "Complaint_userId_createdAt_idx" ON "Complaint"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Complaint_routedOfficeId_status_idx" ON "Complaint"("routedOfficeId", "status");

-- CreateIndex
CREATE INDEX "Complaint_route_status_idx" ON "Complaint"("route", "status");

-- CreateIndex
CREATE INDEX "Complaint_status_createdAt_idx" ON "Complaint"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ComplaintEvidence_storageKey_key" ON "ComplaintEvidence"("storageKey");

-- CreateIndex
CREATE INDEX "ComplaintEvidence_complaintId_idx" ON "ComplaintEvidence"("complaintId");

-- CreateIndex
CREATE INDEX "ComplaintEvent_complaintId_createdAt_idx" ON "ComplaintEvent"("complaintId", "createdAt");

-- AddForeignKey
ALTER TABLE "Complaint" ADD CONSTRAINT "Complaint_officeId_fkey" FOREIGN KEY ("officeId") REFERENCES "Office"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Complaint" ADD CONSTRAINT "Complaint_routedOfficeId_fkey" FOREIGN KEY ("routedOfficeId") REFERENCES "Office"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComplaintEvidence" ADD CONSTRAINT "ComplaintEvidence_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "Complaint"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComplaintEvent" ADD CONSTRAINT "ComplaintEvent_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "Complaint"("id") ON DELETE CASCADE ON UPDATE CASCADE;
