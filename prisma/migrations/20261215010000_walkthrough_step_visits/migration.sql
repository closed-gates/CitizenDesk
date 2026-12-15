-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN IF NOT EXISTS "serviceId" TEXT;
ALTER TABLE "Appointment" ADD COLUMN IF NOT EXISTS "stepKey" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Appointment_serviceId_stepKey_idx" ON "Appointment"("serviceId", "stepKey");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Appointment_userId_serviceId_stepKey_key" ON "Appointment"("userId", "serviceId", "stepKey");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
