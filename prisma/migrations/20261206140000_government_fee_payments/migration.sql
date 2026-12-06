CREATE TYPE "FeePaymentStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'EXPIRED');

CREATE TABLE "FeePayment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "serviceNames" TEXT[] NOT NULL,
    "status" "FeePaymentStatus" NOT NULL DEFAULT 'PENDING',
    "stripeSessionId" TEXT,
    "stripeIntentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" TIMESTAMP(3),
    CONSTRAINT "FeePayment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "FeePayment_positive_total" CHECK ("totalCents" > 0)
);

CREATE TABLE "FeePaymentEvent" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "outcome" "FeePaymentStatus" NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FeePaymentEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "FeePayment_stripeSessionId_key" ON "FeePayment"("stripeSessionId");
CREATE UNIQUE INDEX "FeePayment_stripeIntentId_key" ON "FeePayment"("stripeIntentId");
CREATE INDEX "FeePayment_userId_createdAt_idx" ON "FeePayment"("userId", "createdAt");
CREATE INDEX "FeePaymentEvent_paymentId_recordedAt_idx" ON "FeePaymentEvent"("paymentId", "recordedAt");
ALTER TABLE "FeePaymentEvent" ADD CONSTRAINT "FeePaymentEvent_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "FeePayment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
