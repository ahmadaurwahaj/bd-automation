-- The checked-in initial migration belongs to an older schema shape.
-- This migration transitions a new database from that initial schema to the
-- current JobOS schema, including browser-extension job metadata.

DROP TABLE IF EXISTS "ClaudeJob";
DROP TABLE IF EXISTS "Application";
DROP TABLE IF EXISTS "Profile";
DROP TABLE IF EXISTS "User";

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('NOT_APPLIED', 'CV_READY', 'APPLYING', 'PENDING_CONFIRMATION', 'APPLIED', 'INTERVIEW', 'OFFER', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "AppStatus" AS ENUM ('DRAFT', 'PENDING_CONFIRMATION', 'SUBMITTED', 'FAILED');

-- CreateEnum
CREATE TYPE "FollowUpType" AS ENUM ('EMAIL', 'PORTAL_CHECK');

-- CreateEnum
CREATE TYPE "FollowUpStatus" AS ENUM ('PENDING', 'SENT', 'SKIPPED', 'BOUNCED');

-- CreateEnum
CREATE TYPE "ClaudeStatus" AS ENUM ('RUNNING', 'DONE', 'ERROR');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "anthropicKeyEnc" TEXT,
    "keyVerifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Profile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fullName" TEXT,
    "firstName" TEXT,
    "lastName" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "dateOfBirth" TEXT,
    "nationality" TEXT,
    "address" TEXT,
    "city" TEXT,
    "postalCode" TEXT,
    "country" TEXT DEFAULT 'Germany',
    "profilePhotoUrl" TEXT,
    "linkedinUrl" TEXT,
    "xingUrl" TEXT,
    "githubUrl" TEXT,
    "portfolioUrl" TEXT,
    "websiteUrl" TEXT,
    "currentRole" TEXT,
    "currentCompany" TEXT,
    "yearsExperience" INTEGER,
    "noticePeriod" TEXT,
    "salaryExpectationMin" INTEGER,
    "salaryExpectationMax" INTEGER,
    "salaryExpectationCurrency" TEXT DEFAULT 'EUR',
    "availableFrom" TEXT,
    "headline" TEXT,
    "professionalSummary" TEXT,
    "motivationSummary" TEXT,
    "cvCraftInstructions" TEXT,
    "workPermit" TEXT,
    "requiresSponsorship" BOOLEAN NOT NULL DEFAULT false,
    "rightToWork" TEXT,
    "willingToRelocate" BOOLEAN NOT NULL DEFAULT false,
    "remotePreference" TEXT,
    "preferredContractType" TEXT,
    "hasDrivingLicense" BOOLEAN NOT NULL DEFAULT false,
    "drivingLicenseType" TEXT,
    "hasDisability" BOOLEAN NOT NULL DEFAULT false,
    "genderForForms" TEXT,
    "diversityInfo" TEXT,
    "technicalSkills" TEXT[],
    "softSkills" TEXT[],
    "certifications" TEXT[],
    "publications" TEXT[],
    "awards" TEXT[],
    "volunteerWork" TEXT[],
    "hobbies" TEXT[],
    "languages" JSONB,
    "education" JSONB,
    "experience" JSONB,
    "references" JSONB,
    "referencesOnRequest" BOOLEAN NOT NULL DEFAULT true,
    "baseCVUrl" TEXT,
    "baseCVText" TEXT,
    "includePhotoInCv" BOOLEAN NOT NULL DEFAULT false,
    "profilePhotoPath" TEXT,
    "stepstoneEmail" TEXT,
    "stepstonePasswordEnc" TEXT,
    "xingEmail" TEXT,
    "xingPasswordEnc" TEXT,
    "targetRoles" TEXT[],
    "targetLocations" TEXT[],
    "targetIndustries" TEXT[],
    "excludeCompanyTypes" TEXT[],
    "onboardingDone" BOOLEAN NOT NULL DEFAULT false,
    "onboardingStep" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Job" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "companyDomain" TEXT,
    "companyType" TEXT,
    "location" TEXT,
    "remotePolicy" TEXT,
    "salaryMin" INTEGER,
    "salaryMax" INTEGER,
    "salaryCurrency" TEXT DEFAULT 'EUR',
    "employmentType" TEXT,
    "description" TEXT NOT NULL,
    "applicationUrl" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "externalId" TEXT,
    "postedAt" TIMESTAMP(3),
    "scrapedAt" TIMESTAMP(3),
    "matchScore" INTEGER,
    "matchReasons" TEXT[],
    "gaps" TEXT[],
    "isShortlisted" BOOLEAN NOT NULL DEFAULT false,
    "status" "JobStatus" NOT NULL DEFAULT 'NOT_APPLIED',
    "appliedAt" TIMESTAMP(3),
    "lastStatusCheck" TIMESTAMP(3),
    "followUpDays" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Job_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CV" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "jobId" TEXT,
    "name" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "fileUrl" TEXT,
    "isBase" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CV_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Application" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "cvId" TEXT,
    "coverLetterText" TEXT,
    "coverLetterUrl" TEXT,
    "status" "AppStatus" NOT NULL DEFAULT 'DRAFT',
    "portalType" TEXT,
    "formScreenshot" TEXT,
    "formFieldsSummary" JSONB,
    "formWarnings" TEXT[],
    "stagehandSessionId" TEXT,
    "confirmationRef" TEXT,
    "errorMessage" TEXT,
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Application_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contact" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "name" TEXT,
    "role" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "source" TEXT,
    "emailSent" BOOLEAN NOT NULL DEFAULT false,
    "emailSubject" TEXT,
    "emailBody" TEXT,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Contact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FollowUp" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "type" "FollowUpType" NOT NULL,
    "status" "FollowUpStatus" NOT NULL DEFAULT 'PENDING',
    "emailSubject" TEXT,
    "emailBody" TEXT,
    "sentAt" TIMESTAMP(3),
    "attempt" INTEGER NOT NULL DEFAULT 1,
    "notes" TEXT,
    "contactName" TEXT,
    "contactEmail" TEXT,
    "contactRole" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FollowUp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClaudeJob" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" "ClaudeStatus" NOT NULL DEFAULT 'RUNNING',
    "jobId" TEXT,
    "input" JSONB,
    "output" JSONB,
    "errorMessage" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "ClaudeJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Profile_userId_key" ON "Profile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Job_userId_applicationUrl_key" ON "Job"("userId", "applicationUrl");

-- CreateIndex
CREATE UNIQUE INDEX "Application_jobId_key" ON "Application"("jobId");

-- CreateIndex
CREATE UNIQUE INDEX "Contact_jobId_email_key" ON "Contact"("jobId", "email");

-- AddForeignKey
ALTER TABLE "Profile" ADD CONSTRAINT "Profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Job" ADD CONSTRAINT "Job_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CV" ADD CONSTRAINT "CV_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CV" ADD CONSTRAINT "CV_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "CV"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClaudeJob" ADD CONSTRAINT "ClaudeJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
