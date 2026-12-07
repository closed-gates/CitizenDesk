-- Office visit slots, and the dates an office does not offer them.
ALTER TABLE "Office" ADD COLUMN "closedDates" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "Office" ADD COLUMN "slotCapacity" INTEGER NOT NULL DEFAULT 4;

CREATE TYPE "AppointmentStatus" AS ENUM ('SCHEDULED', 'CONFIRMED');

CREATE TABLE "Appointment" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "applicationId" TEXT,
  "officeId" TEXT NOT NULL,
  "visitOn" DATE NOT NULL,
  "slotStart" TEXT NOT NULL,
  "status" "AppointmentStatus" NOT NULL DEFAULT 'CONFIRMED',
  "reason" TEXT NOT NULL DEFAULT '',
  "remind" BOOLEAN NOT NULL DEFAULT false,
  "remindOn" DATE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "Appointment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Appointment_applicationId_key" ON "Appointment"("applicationId");
CREATE INDEX "Appointment_officeId_visitOn_slotStart_idx" ON "Appointment"("officeId", "visitOn", "slotStart");
CREATE INDEX "Appointment_userId_visitOn_idx" ON "Appointment"("userId", "visitOn");

ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_officeId_fkey" FOREIGN KEY ("officeId") REFERENCES "Office"("id") ON DELETE CASCADE ON UPDATE CASCADE;
