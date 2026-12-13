CREATE TYPE "FeePaymentProvider" AS ENUM ('STRIPE', 'SSLCOMMERZ');

ALTER TABLE "FeePayment"
  ADD COLUMN "provider" "FeePaymentProvider" NOT NULL DEFAULT 'STRIPE',
  ADD COLUMN "sslCheckoutStartedAt" TIMESTAMP(3),
  ADD COLUMN "sslSessionId" TEXT,
  ADD COLUMN "sslCheckoutUrl" TEXT,
  ADD COLUMN "sslBankTransactionId" TEXT;

CREATE UNIQUE INDEX "FeePayment_sslSessionId_key" ON "FeePayment"("sslSessionId");
CREATE UNIQUE INDEX "FeePayment_sslBankTransactionId_key" ON "FeePayment"("sslBankTransactionId");
