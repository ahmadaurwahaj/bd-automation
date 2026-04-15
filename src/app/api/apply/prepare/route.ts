import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { prepareApplication } from "@/lib/stagehand/apply";

export const maxDuration = 120;

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = session.user.id;
  const body = await req.json().catch(() => ({}));
  const { jobId } = body as { jobId: string };

  if (!jobId) return NextResponse.json({ error: "jobId required" }, { status: 400 });

  // Load job
  const job = await prisma.job.findUnique({ where: { id: jobId, userId } });
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  // Verify a tailored CV exists
  const tailoredCV = await prisma.cV.findFirst({
    where: { jobId, userId, isBase: false },
    orderBy: { createdAt: "desc" },
  });
  if (!tailoredCV) {
    return NextResponse.json({ error: "No tailored CV found. Craft your CV first." }, { status: 400 });
  }

  // Upsert Application record
  const application = await prisma.application.upsert({
    where: { jobId },
    create: { userId, jobId, cvId: tailoredCV.id, status: "DRAFT", portalType: undefined },
    update: { status: "DRAFT", cvId: tailoredCV.id },
  });

  // Update job status
  await prisma.job.update({ where: { id: jobId }, data: { status: "APPLYING" } });

  // Run stagehand (or mock)
  const result = await prepareApplication({
    jobId,
    applicationUrl: job.applicationUrl,
    userId,
  });

  // Save result to application
  await prisma.application.update({
    where: { id: application.id },
    data: {
      status: "DRAFT",
      portalType: result.portalType,
      formScreenshot: result.screenshot,
      formFieldsSummary: result.fieldSummary,
      formWarnings: result.warnings,
      stagehandSessionId: result.sessionId,
    },
  });

  return NextResponse.json({
    applicationId: application.id,
    sessionId: result.sessionId,
    screenshot: result.screenshot,
    fieldSummary: result.fieldSummary,
    warnings: result.warnings,
    portalType: result.portalType,
  });
}
