ALTER TABLE "User"
ADD COLUMN "geminiKeyEnc" TEXT,
ADD COLUMN "geminiKeyVerifiedAt" TIMESTAMP(3),
ADD COLUMN "cvAiProvider" TEXT NOT NULL DEFAULT 'anthropic';
