ALTER TABLE "Job" ADD COLUMN "sourceUrl" TEXT;

UPDATE "Job"
SET "sourceUrl" = "applicationUrl"
WHERE "sourceUrl" IS NULL;

CREATE UNIQUE INDEX "Job_userId_sourceUrl_key" ON "Job"("userId", "sourceUrl");
