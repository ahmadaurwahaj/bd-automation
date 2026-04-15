import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { userDataDir } from "@/lib/files";
import { checkPDFATSIssues } from "@/lib/cv/pdf-ats-check";
import { extractTextFromPDF } from "@/lib/cv/pdf-extract";
import { extractProfileFields } from "@/lib/cv/extract";
import { decryptKey } from "@/lib/crypto";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data" }, { status: 400 });
  }

  const fileField = formData.get("file");
  if (!fileField || typeof fileField === "string") {
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  }

  const file = fileField as File;

  // Validate PDF by magic bytes AND extension
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const isPDF =
    file.name.toLowerCase().endsWith(".pdf") ||
    file.type === "application/pdf" ||
    buffer.slice(0, 5).toString("ascii") === "%PDF-";

  if (!isPDF) {
    return NextResponse.json(
      { error: "Only PDF files are accepted. Please export your resume as a PDF." },
      { status: 400 }
    );
  }

  // ── ATS check (local, no LLM) ─────────────────────────────────────────────
  const atsIssues = await checkPDFATSIssues(buffer);
  const hasErrors = atsIssues.some((i) => i.severity === "error");

  if (hasErrors) {
    // Reject upload — give the user actionable feedback
    return NextResponse.json(
      { error: "ATS check failed", atsIssues },
      { status: 422 }
    );
  }

  // ── Extract plain text ───────────────────────────────────────────────────
  let cvText = "";
  try {
    cvText = await extractTextFromPDF(buffer);
  } catch {
    return NextResponse.json({ error: "Failed to read text from PDF" }, { status: 422 });
  }

  // ── Persist to disk ───────────────────────────────────────────────────────
  const dir = userDataDir(userId);
  await fs.mkdir(dir, { recursive: true });

  const pdfPath = path.join(dir, "cv-original.pdf");
  const textPath = path.join(dir, "cv-base-text.txt");

  await fs.writeFile(pdfPath, buffer);
  await fs.writeFile(textPath, cvText, "utf8");

  // ── Update DB ─────────────────────────────────────────────────────────────
  const profile = await prisma.profile.upsert({
    where: { userId },
    update: {
      baseCVText: cvText,
      baseCVUrl: pdfPath,
    },
    create: {
      userId,
      baseCVText: cvText,
      baseCVUrl: pdfPath,
      targetRoles: [],
    },
  });

  // ── Optional: extract structured profile fields via Claude ─────────────
  let extractedFields = null;
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { anthropicKeyEnc: true },
    });

    if (user?.anthropicKeyEnc) {
      const apiKey = decryptKey(user.anthropicKeyEnc);
      extractedFields = await extractProfileFields(cvText, apiKey);
    }
  } catch {
    // Non-fatal — profile extraction is optional
  }

  return NextResponse.json({
    atsIssues,                // may include warnings (non-blocking)
    extractedFields,
    currentProfile: profile,
  });
}
