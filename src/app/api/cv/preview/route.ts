import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { parseCVSections } from "@/lib/cv/cv-types";
import { generateCVPdf } from "@/lib/cv/template-generator";
import { buildCVTemplateInput } from "@/lib/cv/build-template-input";

// ── POST /api/cv/preview ──────────────────────────────────────────────────────
// Accepts { content: string (AI JSON), jobId: string }
// Returns application/pdf inline stream

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  let content: string, jobId: string;
  try {
    const body = await req.json();
    content = body.content;
    jobId   = body.jobId;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!content || !jobId) {
    return NextResponse.json({ error: "content and jobId are required" }, { status: 400 });
  }

  // 1. Parse AI JSON → structured sections
  const aiSections = parseCVSections(content);
  if (!aiSections) {
    return NextResponse.json(
      { error: "CV content is not valid JSON — please re-craft the CV." },
      { status: 422 },
    );
  }

  // 2. Fetch job (auth check) + full profile + user email in parallel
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

  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // 3. Build template input with correct data precedence
  const templateInput = await buildCVTemplateInput(profile, user, aiSections);

  // 4. Generate PDF
  try {
    const pdfBuffer = await generateCVPdf(templateInput);
    return new NextResponse(pdfBuffer.buffer as ArrayBuffer, {
      headers: {
        "Content-Type":        "application/pdf",
        "Content-Disposition": "inline; filename=preview.pdf",
        "Cache-Control":       "no-store",
      },
    });
  } catch (err) {
    console.error("[cv/preview] PDF generation failed:", err);
    return NextResponse.json(
      {
        error:   "Failed to generate PDF preview",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 },
    );
  }
}
