-- A citizen can ask to move a visit. The row keeps the new time, and the office still has to accept it.
ALTER TABLE "Appointment" ADD COLUMN "reschedulePending" BOOLEAN NOT NULL DEFAULT false;
