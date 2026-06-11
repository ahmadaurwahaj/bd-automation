// src/app/api/apply/prepare/route.ts
// Returns immediately with applicationId + automationSessionId.
// Real work runs in the Inngest background job.

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { inngest } from "@/lib/inngest/client";
import { validateStagehandEnvironment } from "@/lib/apply/stagehand-client";

const MAX_ACTIVE_SESSIONS = 3;
const MAX_PREPARES_PER_HOUR = 100;

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = session.user.id;
  const body = await req.json().catch(() => ({}));
  const { jobId } = body as { jobId?: string };

  if (!jobId)
    return NextResponse.json({ error: "jobId required" }, { status: 400 });

  // 1. Load and validate job
  const job = await prisma.job.findUnique({ where: { id: jobId, userId } });
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  // 2. Validate tailored CV exists
  const tailoredCV = await prisma.cV.findFirst({
    where: { jobId, userId, isBase: false },
    orderBy: { createdAt: "desc" },
  });
  if (!tailoredCV) {
    return NextResponse.json(
      { error: "MISSING_TAILORED_CV", message: "No tailored CV found. Craft your CV first." },
      { status: 400 }
    );
  }

  // 3. Validate Stagehand environment before spawning a browser.
  const stagehandConfigError = validateStagehandEnvironment();
  if (stagehandConfigError) {
    return NextResponse.json(
      { error: stagehandConfigError.code, message: stagehandConfigError.message },
      { status: 400 }
    );
  }

  // 4. Rate limit: max active sessions
  const activeSessions = await prisma.applicationAutomationSession.count({
    where: {
      userId,
      status: { in: ["STARTING", "RUNNING", "NEEDS_USER_INPUT", "READY_FOR_REVIEW", "SUBMITTING"] },
    },
  });
  if (activeSessions >= MAX_ACTIVE_SESSIONS) {
    return NextResponse.json(
      { error: "TOO_MANY_SESSIONS", message: "You have too many active applications running. Wait for one to complete." },
      { status: 429 }
    );
  }

  // 5. Rate limit: max prepares per hour
  const recentPrepares = await prisma.applicationAuditEvent.count({
    where: {
      userId,
      type: "prepare.started",
      createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) },
    },
  });
  if (recentPrepares >= MAX_PREPARES_PER_HOUR) {
    return NextResponse.json(
      { error: "RATE_LIMITED", message: "Too many application attempts this hour. Please try again later." },
      { status: 429 }
    );
  }

  // 6. Upsert Application record
  const application = await prisma.application.upsert({
    where: { jobId },
    create: { userId, jobId, cvId: tailoredCV.id, status: "PREPARING" },
    update: { status: "PREPARING", cvId: tailoredCV.id, errorMessage: null },
  });

  // 7. Create automation session (10-minute TTL)
  const automationSession = await prisma.applicationAutomationSession.create({
    data: {
      userId,
      applicationId: application.id,
      status: "STARTING",
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    },
  });

  // 8. Enqueue background job — returns immediately. Keep the job in CV_READY
  // until the automation has produced a reviewable application.
  await inngest.send({
    name: "apply/prepare",
    data: {
      applicationId: application.id,
      automationSessionId: automationSession.id,
      userId,
      jobId,
    },
  });

  return NextResponse.json({
    applicationId: application.id,
    automationSessionId: automationSession.id,
    status: "PREPARING",
  });
}
