-- Harden dynamic portal connections for production use.
-- This migration is defensive because an earlier migration for these models was comment-only
-- and some local databases may have received the tables via schema push.

DO $$ BEGIN
  CREATE TYPE "PortalAuthStrategy" AS ENUM ('NONE', 'PASSWORD', 'SESSION_COOKIE', 'OAUTH');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "PortalConnectionStatus" AS ENUM ('CONNECTED', 'NEEDS_REAUTH', 'FAILED', 'DISCONNECTED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "Portal" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "domainPatterns" TEXT[],
  "authStrategy" "PortalAuthStrategy" NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Portal_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Portal" ADD COLUMN IF NOT EXISTS "createdByUserId" TEXT;

DO $$ BEGIN
  ALTER TABLE "Portal"
    ADD CONSTRAINT "Portal_createdByUserId_fkey"
    FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "Portal_slug_key" ON "Portal"("slug");
CREATE INDEX IF NOT EXISTS "Portal_createdByUserId_idx" ON "Portal"("createdByUserId");

CREATE TABLE IF NOT EXISTS "UserPortalConnection" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "portalId" TEXT NOT NULL,
  "status" "PortalConnectionStatus" NOT NULL DEFAULT 'DISCONNECTED',
  "username" TEXT,
  "loginUrl" TEXT,
  "credentialsEnc" TEXT,
  "lastVerifiedAt" TIMESTAMP(3),
  "lastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UserPortalConnection_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "UserPortalConnection" ADD COLUMN IF NOT EXISTS "username" TEXT;
ALTER TABLE "UserPortalConnection" ADD COLUMN IF NOT EXISTS "loginUrl" TEXT;

DO $$ BEGIN
  ALTER TABLE "UserPortalConnection"
    ADD CONSTRAINT "UserPortalConnection_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "UserPortalConnection"
    ADD CONSTRAINT "UserPortalConnection_portalId_fkey"
    FOREIGN KEY ("portalId") REFERENCES "Portal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "UserPortalConnection_userId_portalId_key" ON "UserPortalConnection"("userId", "portalId");
