import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { extensionJson, extensionOptions } from "@/lib/extension/cors";
import { normalizeApplicationUrl, parseOptionalDate, validateExtensionJobPayload } from "@/lib/extension/validate-extension-job";
import { scoreJobForUser } from "@/lib/jobs/score-job-for-user";

export async function OPTIONS(request: Request) {
  return extensionOptions(request);
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return extensionJson(request, { error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const applicationUrl = url.searchParams.get("applicationUrl");

  if (!applicationUrl) {
    return extensionJson(request, { error: "applicationUrl is required" }, { status: 400 });
  }

  let normalizedUrl: string;
  try {
    normalizedUrl = normalizeApplicationUrl(applicationUrl);
  } catch {
    return extensionJson(request, { error: "applicationUrl must be a valid URL" }, { status: 400 });
  }

  const existing = await prisma.job.findUnique({
    where: {
      userId_applicationUrl: {
        userId: session.user.id,
        applicationUrl: normalizedUrl,
      },
    },
    select: {
      id: true,
      title: true,
      company: true,
      matchScore: true,
    },
  });

  if (!existing) {
    return extensionJson(request, { status: "not_found" });
  }

  return extensionJson(request, {
    status: "duplicate",
    job: {
      ...existing,
      viewUrl: `/jobs/${existing.id}`,
    },
  });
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

  const existing = await prisma.job.findUnique({
    where: {
      userId_applicationUrl: {
        userId,
        applicationUrl: job.applicationUrl,
      },
    },
    select: {
      id: true,
      title: true,
      company: true,
      matchScore: true,
    },
  });

  if (existing) {
    return extensionJson(request, {
      status: "duplicate",
      job: {
        ...existing,
        viewUrl: `/jobs/${existing.id}`,
      },
    });
  }

  let scoringWarning: string | null = null;
  let score = {
    matchScore: null as number | null,
    matchReasons: [] as string[],
    gaps: [] as string[],
  };

  try {
    score = await scoreJobForUser(userId, job);
  } catch (error) {
    scoringWarning = error instanceof Error ? error.message : "Scoring failed";
  }

  const created = await prisma.job.create({
    data: {
      userId,
      title: job.title,
      company: job.company,
      applicationUrl: job.applicationUrl,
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
    },
    select: {
      id: true,
      title: true,
      company: true,
      applicationUrl: true,
      matchScore: true,
      matchReasons: true,
      gaps: true,
    },
  });

  return extensionJson(request, {
    status: "created",
    job: {
      ...created,
      viewUrl: `/jobs/${created.id}`,
    },
    ...(scoringWarning ? { warning: scoringWarning } : {}),
  }, { status: 201 });
}
