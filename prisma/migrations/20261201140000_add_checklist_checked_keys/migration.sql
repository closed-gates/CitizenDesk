-- AlterTable
ALTER TABLE "SavedChecklist" ADD COLUMN "checkedKeys" JSONB NOT NULL DEFAULT '[]';
