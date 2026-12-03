-- Fee options a citizen can pick on the matching application form.
ALTER TABLE "Walkthrough" ADD COLUMN "feeChoices" JSONB NOT NULL DEFAULT '[]';
