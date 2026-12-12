-- CreateEnum
CREATE TYPE "QueueStage" AS ENUM ('WAITING', 'CALLED', 'IN_SERVICE', 'COMPLETED', 'CANCELLED');

-- AlterTable
ALTER TABLE "Office" ADD COLUMN     "queueMinutes" INTEGER;

-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "queueCompletedOn" DATE;

-- CreateTable
CREATE TABLE "QueueToken" (
    "id" SERIAL NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "officeId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "prioritySlot" TEXT NOT NULL,
    "queuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "stage" "QueueStage" NOT NULL DEFAULT 'WAITING',
    "desk" INTEGER,
    "minutes" INTEGER,

    CONSTRAINT "QueueToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QueueEvent" (
    "id" SERIAL NOT NULL,
    "tokenId" INTEGER NOT NULL,
    "stage" "QueueStage" NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "desk" INTEGER,

    CONSTRAINT "QueueEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "QueueToken_officeId_day_stage_idx" ON "QueueToken"("officeId", "day", "stage");

-- CreateIndex
CREATE UNIQUE INDEX "QueueToken_appointmentId_day_key" ON "QueueToken"("appointmentId", "day");

-- CreateIndex
CREATE INDEX "QueueEvent_tokenId_id_idx" ON "QueueEvent"("tokenId", "id");

-- AddForeignKey
ALTER TABLE "QueueToken" ADD CONSTRAINT "QueueToken_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QueueToken" ADD CONSTRAINT "QueueToken_officeId_fkey" FOREIGN KEY ("officeId") REFERENCES "Office"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QueueEvent" ADD CONSTRAINT "QueueEvent_tokenId_fkey" FOREIGN KEY ("tokenId") REFERENCES "QueueToken"("id") ON DELETE CASCADE ON UPDATE CASCADE;
