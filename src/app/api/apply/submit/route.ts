// src/app/api/apply/submit/route.ts
// Verifies consent and enqueues the submit Inngest job.

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { inngest } from "@/lib/inngest/client";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = session.user.id;
  const body = await req.json().catch(() => ({}));
  const { applicationId, automationSessionId } = body as {
    applicationId?: string;
    automationSessionId?: string;
  };

  if (!applicationId || !automationSessionId) {
    return NextResponse.json(
      { error: "applicationId and automationSessionId required" },
      { status: 400 }
    );
  }

  // 1. Ownership check
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    select: { userId: true, status: true, jobId: true },
  });

  if (!application || application.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // 2. Verify status allows submission. NEEDS_USER_INPUT is allowed because
  // the user may have manually completed missing fields in the live browser.
  const allowedStatuses = ["READY_FOR_REVIEW", "NEEDS_USER_INPUT", "EXPIRED"] as const;
  if (!allowedStatuses.includes(application.status as typeof allowedStatuses[number])) {
    return NextResponse.json(
      { error: "Application is not ready for submission", status: application.status },
      { status: 409 }
    );
  }

  // 3. Record user consent and move state immediately so polling waits for
  // the submit worker instead of reopening the manual-input review modal.
  await Promise.all([
    prisma.application.update({
      where: { id: applicationId },
      data: { consentConfirmedAt: new Date(), status: "SUBMITTING" },
    }),
    prisma.applicationAutomationSession.updateMany({
      where: { id: automationSessionId, applicationId, userId },
      data: { status: "SUBMITTING", currentStep: "Starting submission" },
    }),
  ]);

  // 4. Enqueue submit job
  await inngest.send({
    name: "apply/submit",
    data: {
      applicationId,
      automationSessionId,
      userId,
      jobId: application.jobId,
    },
  });

  return NextResponse.json({ status: "SUBMITTING" });
}
