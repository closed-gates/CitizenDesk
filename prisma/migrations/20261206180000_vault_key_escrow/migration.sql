ALTER TABLE "VaultDocument" ADD COLUMN "wrappedKey" TEXT;

CREATE TABLE "VaultRecoveryAudit" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "citizenId" TEXT NOT NULL,
    "formSlug" TEXT NOT NULL,
    "documentKey" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VaultRecoveryAudit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "VaultRecoveryAudit_citizenId_createdAt_idx" ON "VaultRecoveryAudit"("citizenId", "createdAt");
CREATE INDEX "VaultRecoveryAudit_adminId_createdAt_idx" ON "VaultRecoveryAudit"("adminId", "createdAt");
