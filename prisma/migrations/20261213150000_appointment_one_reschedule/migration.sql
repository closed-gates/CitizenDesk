-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN "citizenRescheduleUsed" BOOLEAN NOT NULL DEFAULT false;

-- Existing pending citizen reschedules have already used their one request.
UPDATE "Appointment" SET "citizenRescheduleUsed" = true WHERE "reschedulePending" = true;
