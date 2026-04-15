import { NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { userDataDir, ensureOutputDir } from "@/lib/files";
import { injectRewrittenContentPDF } from "@/lib/cv/pdf-inject";

// ── POST /api/cv/export ────────────────────────────────────────────────────────
//
// Body:
//   { cvId?, content, jobId }            → save to DB + inject into PDF
//   { cvId?, content, jobId, saveOnly }  → save to DB only (no PDF generated)
//
// Returns:
//   { cv, fileUrl?, appliedCount?, totalChanges? }

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  const body = await req.json().catch(() => ({})) as {
    cvId?: string;
    content: string;
    jobId: string;
    saveOnly?: boolean;
  };

  const { cvId, content, jobId, saveOnly = false } = body;

  if (!content || !jobId) {
    return NextResponse.json({ error: "content and jobId required" }, { status: 400 });
  }

  // ── Upsert CV record ────────────────────────────────────────────────────────
  let cv;
  if (cvId) {
    cv = await prisma.cV.update({
      where: { id: cvId, userId },
      data: { content, updatedAt: new Date() },
    });
  } else {
    const job = await prisma.job.findUnique({
      where: { id: jobId, userId },
      select: { title: true, company: true },
    });
    cv = await prisma.cV.create({
      data: {
        userId,
        jobId,
        name: `Tailored CV — ${job?.title ?? "Job"} @ ${job?.company ?? ""}`,
        content,
        isBase: false,
      },
    });
  }

  // ── Save-only mode: return immediately ────────────────────────────────────
  if (saveOnly) {
    await prisma.job.update({
      where: { id: jobId },
      data: { status: "CV_READY" },
    });
    return NextResponse.json({ cv });
  }

  // ── Full export: inject changes into the original PDF ─────────────────────
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { baseCVUrl: true, baseCVText: true },
  });

  if (!profile?.baseCVUrl) {
    return NextResponse.json({ error: "Upload a base PDF CV first" }, { status: 400 });
  }

  let originalPdfBuffer: Buffer;
  try {
    originalPdfBuffer = await fs.readFile(profile.baseCVUrl);
  } catch {
    return NextResponse.json({ error: "Original PDF not found on disk" }, { status: 500 });
  }

  await ensureOutputDir(userId);
  const outputPath = path.join(userDataDir(userId), "output", `cv-${jobId}.pdf`);

  let appliedCount = 0;
  let totalChanges = 0;

  try {
    const result = await injectRewrittenContentPDF(
      originalPdfBuffer,
      profile.baseCVText ?? "",
      content
    );
    await fs.writeFile(outputPath, result.buffer);
    appliedCount = result.appliedCount;
    totalChanges = result.totalChanges;
  } catch (err) {
    console.error("[cv/export] PDF inject failed:", err);
    return NextResponse.json({ error: "Failed to generate PDF" }, { status: 500 });
  }

  cv = await prisma.cV.update({
    where: { id: cv.id },
    data: { fileUrl: outputPath },
  });

  await prisma.job.update({
    where: { id: jobId },
    data: { status: "CV_READY" },
  });

  return NextResponse.json({
    cv,
    fileUrl: `/api/cv/download?cvId=${cv.id}`,
    appliedCount,
    totalChanges,
  });
}
