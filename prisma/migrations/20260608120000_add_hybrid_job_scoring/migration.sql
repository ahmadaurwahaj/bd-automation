ALTER TABLE "Job"
ADD COLUMN "matchBreakdown" JSONB,
ADD COLUMN "matchConfidence" INTEGER,
ADD COLUMN "matchScoringVersion" TEXT,
ADD COLUMN "matchScoredAt" TIMESTAMP(3),
ADD COLUMN "matchWarnings" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "jobRequirements" JSONB;
