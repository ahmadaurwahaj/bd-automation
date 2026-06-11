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

  // 2. Verify status allows submission
  const allowedStatuses = ["READY_FOR_REVIEW", "EXPIRED"] as const;
  if (!allowedStatuses.includes(application.status as typeof allowedStatuses[number])) {
    return NextResponse.json(
      { error: "Application is not ready for submission", status: application.status },
      { status: 409 }
    );
  }

  // 3. Record user consent (required before submit job will execute)
  await prisma.application.update({
    where: { id: applicationId },
    data: { consentConfirmedAt: new Date() },
  });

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
