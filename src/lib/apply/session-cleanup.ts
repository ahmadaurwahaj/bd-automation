import { prisma } from "@/lib/db";
import { cancelLocalPlaywrightSession } from "@/lib/apply/local-playwright-worker-client";
import type { AppStatus, AutomationSessionStatus, JobStatus } from "@/generated/prisma";

const ACTIVE_AUTOMATION_STATUSES: AutomationSessionStatus[] = [
  "STARTING",
  "RUNNING",
  "NEEDS_USER_INPUT",
  "READY_FOR_REVIEW",
  "SUBMITTING",
];

const ACTIVE_APPLICATION_STATUSES: AppStatus[] = [
  "PREPARING",
  "NEEDS_USER_INPUT",
  "READY_FOR_REVIEW",
  "SUBMITTING",
];

const RESETTABLE_JOB_STATUSES: JobStatus[] = ["APPLYING", "PENDING_CONFIRMATION"];

export async function expireStaleApplicationSessions(userId: string): Promise<number> {
  const now = new Date();
  const staleBefore = new Date(now.getTime() - 15 * 60 * 1000);

  const staleSessions = await prisma.applicationAutomationSession.findMany({
    where: {
      userId,
      status: { in: ACTIVE_AUTOMATION_STATUSES },
      OR: [
        { expiresAt: { lt: now } },
        { lastHeartbeatAt: { lt: staleBefore } },
        { lastHeartbeatAt: null, createdAt: { lt: staleBefore } },
      ],
    },
    select: {
      id: true,
      applicationId: true,
      provider: true,
    },
  });

  if (staleSessions.length === 0) return 0;

  const sessionIds = staleSessions.map((item) => item.id);
  const applicationIds = [...new Set(staleSessions.map((item) => item.applicationId))];
  const applications = await prisma.application.findMany({
    where: { id: { in: applicationIds }, userId },
    select: { id: true, jobId: true },
  });
  const jobIds = [...new Set(applications.map((item) => item.jobId))];

  await Promise.allSettled(
    staleSessions
      .filter((item) => item.provider === "local-playwright")
      .map((item) =>
        cancelLocalPlaywrightSession({
          applicationId: item.applicationId,
          automationSessionId: item.id,
        })
      )
  );

  await prisma.$transaction([
    prisma.applicationAutomationSession.updateMany({
      where: { id: { in: sessionIds } },
      data: {
        status: "EXPIRED",
        currentStep: "Session expired and was cleaned up",
        lastErrorCode: "SESSION_EXPIRED",
        lastErrorMessage: "The automation session expired.",
      },
    }),
    prisma.application.updateMany({
      where: {
        id: { in: applicationIds },
        status: { in: ACTIVE_APPLICATION_STATUSES },
      },
      data: { status: "EXPIRED" },
    }),
    prisma.job.updateMany({
      where: {
        id: { in: jobIds },
        status: { in: RESETTABLE_JOB_STATUSES },
      },
      data: { status: "CV_READY" },
    }),
  ]);

  return staleSessions.length;
}
