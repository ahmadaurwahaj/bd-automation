import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { submitApplication } from "@/lib/stagehand/submit";

export const maxDuration = 60;

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = session.user.id;
  const body = await req.json().catch(() => ({}));
  const { sessionId, jobId } = body as { sessionId: string; jobId: string };

  if (!sessionId || !jobId) return NextResponse.json({ error: "sessionId and jobId required" }, { status: 400 });

  const job = await prisma.job.findUnique({ where: { id: jobId, userId } });
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  const application = await prisma.application.findUnique({ where: { jobId } });
  if (!application) return NextResponse.json({ error: "Application not found" }, { status: 404 });

  const result = await submitApplication(sessionId);

  if (result.success) {
    // Update job + application status
    await Promise.all([
      prisma.job.update({ where: { id: jobId }, data: { status: "APPLIED", appliedAt: new Date() } }),
      prisma.application.update({
        where: { id: application.id },
        data: {
          status: "SUBMITTED",
          confirmationRef: result.confirmationRef,
          submittedAt: new Date(),
          stagehandSessionId: null,
        },
      }),
      // Auto-create follow-up
      prisma.followUp.upsert({
        where: { id: `fu_${jobId}` },
        create: {
          id: `fu_${jobId}`,
          userId,
          jobId,
          dueDate: new Date(Date.now() + (job.followUpDays ?? 7) * 24 * 60 * 60 * 1000),
          type: "EMAIL",
          status: "PENDING",
        },
        update: {},
      }),
    ]);
  } else {
    await prisma.application.update({
      where: { id: application.id },
      data: { status: "FAILED", errorMessage: result.errorMessage },
    });
    await prisma.job.update({ where: { id: jobId }, data: { status: "CV_READY" } });
  }

  return NextResponse.json({
    success: result.success,
    confirmationRef: result.confirmationRef,
    errorMessage: result.errorMessage,
  });
}
