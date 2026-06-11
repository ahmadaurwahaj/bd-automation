-- Migration: add_auto_apply_models
-- Adds ApplicationAutomationSession, ApplicationAuditEvent,
-- expands AppStatus enum, and adds new Application fields.

-- 1. Expand AppStatus enum with new states
ALTER TYPE "AppStatus" ADD VALUE IF NOT EXISTS 'PREPARING';
ALTER TYPE "AppStatus" ADD VALUE IF NOT EXISTS 'NEEDS_PORTAL_CONNECTION';
ALTER TYPE "AppStatus" ADD VALUE IF NOT EXISTS 'NEEDS_USER_INPUT';
ALTER TYPE "AppStatus" ADD VALUE IF NOT EXISTS 'READY_FOR_REVIEW';
ALTER TYPE "AppStatus" ADD VALUE IF NOT EXISTS 'SUBMITTING';
ALTER TYPE "AppStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';
ALTER TYPE "AppStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';

-- 2. Create AutomationSessionStatus enum
DO $$ BEGIN
  CREATE TYPE "AutomationSessionStatus" AS ENUM (
    'STARTING', 'RUNNING', 'NEEDS_USER_INPUT', 'READY_FOR_REVIEW',
    'SUBMITTING', 'SUBMITTED', 'FAILED', 'CANCELLED', 'EXPIRED'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 3. Add new columns to Application
ALTER TABLE "Application"
  ADD COLUMN IF NOT EXISTS "resolvedApplicationUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "consentConfirmedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "lastPreparedAt" TIMESTAMP(3);

-- 4. Create ApplicationAutomationSession table
CREATE TABLE IF NOT EXISTS "ApplicationAutomationSession" (
  "id"                   TEXT NOT NULL,
  "userId"               TEXT NOT NULL,
  "applicationId"        TEXT NOT NULL,
  "status"               "AutomationSessionStatus" NOT NULL DEFAULT 'STARTING',
  "provider"             TEXT NOT NULL DEFAULT 'browserbase',
  "browserbaseSessionId" TEXT,
  "liveSessionUrl"       TEXT,
  "resolvedUrl"          TEXT,
  "currentStep"          TEXT,
  "lastErrorCode"        TEXT,
  "lastErrorMessage"     TEXT,
  "expiresAt"            TIMESTAMP(3) NOT NULL,
  "lastHeartbeatAt"      TIMESTAMP(3),
  "createdAt"            TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"            TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApplicationAutomationSession_pkey" PRIMARY KEY ("id")
);

-- Foreign keys for ApplicationAutomationSession
ALTER TABLE "ApplicationAutomationSession"
  ADD CONSTRAINT "ApplicationAutomationSession_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ApplicationAutomationSession_applicationId_fkey"
    FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Indexes for ApplicationAutomationSession
CREATE INDEX IF NOT EXISTS "ApplicationAutomationSession_userId_idx" ON "ApplicationAutomationSession"("userId");
CREATE INDEX IF NOT EXISTS "ApplicationAutomationSession_applicationId_idx" ON "ApplicationAutomationSession"("applicationId");
CREATE INDEX IF NOT EXISTS "ApplicationAutomationSession_status_idx" ON "ApplicationAutomationSession"("status");
CREATE INDEX IF NOT EXISTS "ApplicationAutomationSession_expiresAt_idx" ON "ApplicationAutomationSession"("expiresAt");

-- 5. Create ApplicationAuditEvent table
CREATE TABLE IF NOT EXISTS "ApplicationAuditEvent" (
  "id"            TEXT NOT NULL,
  "userId"        TEXT NOT NULL,
  "applicationId" TEXT NOT NULL,
  "type"          TEXT NOT NULL,
  "message"       TEXT,
  "metadata"      JSONB,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApplicationAuditEvent_pkey" PRIMARY KEY ("id")
);

-- Indexes for ApplicationAuditEvent
CREATE INDEX IF NOT EXISTS "ApplicationAuditEvent_userId_idx" ON "ApplicationAuditEvent"("userId");
CREATE INDEX IF NOT EXISTS "ApplicationAuditEvent_applicationId_idx" ON "ApplicationAuditEvent"("applicationId");
CREATE INDEX IF NOT EXISTS "ApplicationAuditEvent_type_idx" ON "ApplicationAuditEvent"("type");
