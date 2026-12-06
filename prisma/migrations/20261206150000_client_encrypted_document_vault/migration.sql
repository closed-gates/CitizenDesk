CREATE TABLE "VaultDocument" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "formSlug" TEXT NOT NULL,
    "documentKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "salt" TEXT NOT NULL,
    "iv" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VaultDocument_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "VaultDocument_userId_formSlug_documentKey_key" ON "VaultDocument"("userId", "formSlug", "documentKey");
CREATE INDEX "VaultDocument_userId_idx" ON "VaultDocument"("userId");
