// src/app/api/apply/cancel/route.ts
// Cancels an active automation session and resets application state.

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { cancelLocalPlaywrightSession } from "@/lib/apply/local-playwright-worker-client";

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

  if (!applicationId) {
    return NextResponse.json({ error: "applicationId required" }, { status: 400 });
  }

  // Ownership check
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    select: { userId: true, jobId: true },
  });

  if (!application || application.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const updates: Promise<unknown>[] = [
    // Reset application to CANCELLED
    prisma.application.update({
      where: { id: applicationId },
      data: { status: "CANCELLED" },
    }),
    // Reset job status
    prisma.job.update({
      where: { id: application.jobId },
      data: { status: "CV_READY" },
    }),
  ];

  // Mark automation session cancelled
  if (automationSessionId) {
    updates.push(cancelLocalPlaywrightSession({ applicationId, automationSessionId }));

    updates.push(
      prisma.applicationAutomationSession.update({
        where: { id: automationSessionId },
        data: { status: "CANCELLED" },
      })
    );

  }

  await Promise.allSettled(updates);

  return NextResponse.json({ cancelled: true });
}
