import { NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { userDataDir, ensureOutputDir } from "@/lib/files";
import { parseCVSections } from "@/lib/cv/cv-types";
import { generateCVPdf } from "@/lib/cv/template-generator";
import { buildCVTemplateInput } from "@/lib/cv/build-template-input";

// ── POST /api/cv/export ───────────────────────────────────────────────────────
// Persists CV record, generates PDF on disk, returns download URL.
// Body: { cvId?: string, content: string, jobId: string, saveOnly?: boolean }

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
    return NextResponse.json({ error: "content and jobId are required" }, { status: 400 });
  }

  // 1. Fetch job + full profile + user email in parallel
  const [job, profile, user] = await Promise.all([
    prisma.job.findUnique({
      where: { id: jobId, userId },
      select: { title: true, company: true },
    }),
    prisma.profile.findUnique({
      where: { userId },
      select: {
        fullName:         true,
        headline:         true,
        email:            true,   // optional override; falls back to user.email
        phone:            true,
        city:             true,
        country:          true,
        linkedinUrl:      true,
        githubUrl:        true,
        portfolioUrl:     true,
        includePhotoInCv: true,
        profilePhotoPath: true,
        // Skill data merged into AI output
        technicalSkills:  true,
        softSkills:       true,
        certifications:   true,
      },
    }),
    // Always fetch the auth email — profile.email is rarely set
    prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    }),
  ]);

  if (!job)  return NextResponse.json({ error: "Job not found" },  { status: 404 });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  // 2. Upsert CV record
  let cv;
  if (cvId) {
    cv = await prisma.cV.update({
      where: { id: cvId, userId },
      data: { content, updatedAt: new Date() },
    });
  } else {
    cv = await prisma.cV.create({
      data: {
        userId,
        jobId,
        name: `Tailored CV — ${job.title} @ ${job.company}`,
        content,
        isBase: false,
      },
    });
  }

  // 3. Save-only: persist text, mark job ready, return early
  if (saveOnly) {
    await prisma.job.update({ where: { id: jobId }, data: { status: "CV_READY" } });
    return NextResponse.json({ cv });
  }

  // 4. Parse AI JSON → structured sections
  const aiSections = parseCVSections(content);
  if (!aiSections) {
    return NextResponse.json(
      { error: "CV content is not valid JSON — please re-craft the CV." },
      { status: 422 },
    );
  }

  // 5. Build template input with correct data precedence
  const templateInput = await buildCVTemplateInput(profile, user, aiSections);

  // 6. Generate PDF
  await ensureOutputDir(userId);
  const outputPath = path.join(userDataDir(userId), "output", `cv-${jobId}.pdf`);

  try {
    const pdfBuffer = await generateCVPdf(templateInput);
    await fs.writeFile(outputPath, pdfBuffer);
  } catch (err) {
    console.error("[cv/export] PDF generation failed:", err);
    return NextResponse.json(
      {
        error:   "Failed to generate PDF",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 },
    );
  }

  // 7. Persist file path + mark job ready
  cv = await prisma.cV.update({
    where: { id: cv.id },
    data: { fileUrl: outputPath },
  });
  await prisma.job.update({ where: { id: jobId }, data: { status: "CV_READY" } });

  return NextResponse.json({ cv, fileUrl: `/api/cv/download?cvId=${cv.id}` });
}
