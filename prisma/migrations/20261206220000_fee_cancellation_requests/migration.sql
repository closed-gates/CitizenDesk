ALTER TABLE "FeePayment" ADD COLUMN "departments" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
-- Keep Stripe event history when an unpaid payment is deleted after approval.
ALTER TABLE "FeePaymentEvent" DROP CONSTRAINT "FeePaymentEvent_paymentId_fkey";

CREATE TABLE "FeeCancellation" (
  "paymentId" TEXT NOT NULL,
  "department" TEXT NOT NULL,
  "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "approvedAt" TIMESTAMP(3),
  "approvedBy" TEXT,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "FeeCancellation_pkey" PRIMARY KEY ("paymentId", "department")
);
CREATE INDEX "FeeCancellation_department_completedAt_idx" ON "FeeCancellation"("department", "completedAt");
