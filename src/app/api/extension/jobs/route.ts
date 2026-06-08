import { auth } from "@/auth";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { extensionJson, extensionOptions } from "@/lib/extension/cors";
import { normalizeApplicationUrl, parseOptionalDate, validateExtensionJobPayload } from "@/lib/extension/validate-extension-job";
import { scoreJobForUser, type JobScoreResult } from "@/lib/jobs/score-job-for-user";

export async function OPTIONS(request: Request) {
  return extensionOptions(request);
}

function isUniqueConstraintError(error: unknown) {
  return typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002";
}

async function findExistingJob(userId: string, urls: { applicationUrl?: string | null; sourceUrl?: string | null }) {
  const conditions = [
    urls.sourceUrl ? { sourceUrl: urls.sourceUrl } : null,
    urls.applicationUrl ? { applicationUrl: urls.applicationUrl } : null,
  ].filter(Boolean) as Array<{ sourceUrl: string } | { applicationUrl: string }>;

  if (conditions.length === 0) return null;

  return prisma.job.findFirst({
    where: {
      userId,
      OR: conditions,
    },
    select: {
      id: true,
      title: true,
      company: true,
      applicationUrl: true,
      sourceUrl: true,
      matchScore: true,
      matchReasons: true,
      gaps: true,
      matchBreakdown: true,
      matchConfidence: true,
      matchWarnings: true,
      matchScoringVersion: true,
    },
  });
}

function duplicateResponse(request: Request, existing: NonNullable<Awaited<ReturnType<typeof findExistingJob>>>) {
  return extensionJson(request, {
    status: "duplicate",
    job: {
      ...existing,
      viewUrl: `/jobs?jobId=${existing.id}`,
    },
  });
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return extensionJson(request, { error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const applicationUrl = url.searchParams.get("applicationUrl");
  const sourceUrl = url.searchParams.get("sourceUrl");

  if (!applicationUrl && !sourceUrl) {
    return extensionJson(request, { error: "applicationUrl or sourceUrl is required" }, { status: 400 });
  }

  let normalizedApplicationUrl: string | null = null;
  let normalizedSourceUrl: string | null = null;
  try {
    normalizedApplicationUrl = applicationUrl ? normalizeApplicationUrl(applicationUrl) : null;
    normalizedSourceUrl = sourceUrl ? normalizeApplicationUrl(sourceUrl) : null;
  } catch {
    return extensionJson(request, { error: "URL must be valid" }, { status: 400 });
  }

  const existing = await findExistingJob(session.user.id, {
    applicationUrl: normalizedApplicationUrl,
    sourceUrl: normalizedSourceUrl,
  });

  if (!existing) {
    return extensionJson(request, { status: "not_found" });
  }

  return duplicateResponse(request, existing);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return extensionJson(request, { error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const validated = validateExtensionJobPayload(body);
  if (!validated.ok) {
    return extensionJson(request, { error: "Invalid job payload", details: validated.error }, { status: 400 });
  }

  const userId = session.user.id;
  const job = validated.job;

  const existing = await findExistingJob(userId, {
    applicationUrl: job.applicationUrl,
    sourceUrl: job.sourceUrl,
  });

  if (existing) {
    return duplicateResponse(request, existing);
  }

  let scoringWarning: string | null = null;
  let score: JobScoreResult = {
    matchScore: null as number | null,
    matchReasons: [] as string[],
    gaps: [] as string[],
    breakdown: null,
    confidence: null as number | null,
    requirements: null,
    hardRequirementGates: [],
    warnings: [] as string[],
    version: "hybrid-v2",
  };

  try {
    score = await scoreJobForUser(userId, job);
  } catch (error) {
    scoringWarning = error instanceof Error ? error.message : "Scoring failed";
  }

  let created: {
    id: string;
    title: string;
    company: string;
    applicationUrl: string;
    matchScore: number | null;
    matchReasons: string[];
    gaps: string[];
    matchBreakdown: unknown;
    matchConfidence: number | null;
    matchWarnings: string[];
    matchScoringVersion: string | null;
  };

  try {
    created = await prisma.job.create({
      data: {
        userId,
        title: job.title,
        company: job.company,
        applicationUrl: job.applicationUrl,
        sourceUrl: job.sourceUrl,
        description: job.description,
        location: job.location,
        remotePolicy: job.remotePolicy,
        salaryMin: job.salaryMin,
        salaryMax: job.salaryMax,
        salaryCurrency: job.salaryCurrency || "EUR",
        salaryPeriod: job.salaryPeriod,
        employmentType: job.employmentType,
        companyType: "other",
        source: job.source,
        postedAt: parseOptionalDate(job.postedAt),
        scrapedAt: parseOptionalDate(job.scrapedAt),
        matchScore: score.matchScore,
        matchReasons: score.matchReasons,
        gaps: score.gaps,
        matchBreakdown: score.breakdown ? { ...score.breakdown } : Prisma.JsonNull,
        matchConfidence: score.confidence,
        matchWarnings: scoringWarning ? [...score.warnings, scoringWarning] : score.warnings,
        matchScoringVersion: score.version,
        matchScoredAt: new Date(),
        jobRequirements: score.requirements ?? Prisma.JsonNull,
      },
      select: {
        id: true,
        title: true,
        company: true,
        applicationUrl: true,
        matchScore: true,
        matchReasons: true,
        gaps: true,
        matchBreakdown: true,
        matchConfidence: true,
        matchWarnings: true,
        matchScoringVersion: true,
      },
    });
  } catch (error) {
    if (!isUniqueConstraintError(error)) throw error;

    const duplicate = await findExistingJob(userId, {
      applicationUrl: job.applicationUrl,
      sourceUrl: job.sourceUrl,
    });
    if (duplicate) return duplicateResponse(request, duplicate);

    throw error;
  }

  return extensionJson(request, {
    status: "created",
    job: {
      ...created,
      viewUrl: `/jobs?jobId=${created.id}`,
    },
    ...(scoringWarning ? { warning: scoringWarning } : {}),
  }, { status: 201 });
}
