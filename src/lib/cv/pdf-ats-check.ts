// ─── Local ATS check for PDF resumes ─────────────────────────────────────────
// Uses pdf-parse locally — no LLM calls.
// Returns errors (block upload) and warnings (allow but flag).

export interface PDFATSIssue {
  type: string;
  severity: "error" | "warning";
  message: string;
  suggestion: string;
}

// pdf-parse is a CJS module; dynamic import + cast avoids ESM type mismatch.
async function getPdfParse(): Promise<
  (buf: Buffer, opts?: object) => Promise<{ text: string; numpages: number }>
> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mod = (await import("pdf-parse")) as any;
  return mod.default ?? mod;
}

export async function checkPDFATSIssues(buffer: Buffer): Promise<PDFATSIssue[]> {
  const issues: PDFATSIssue[] = [];
  const pdfParse = await getPdfParse();

  let data: { text: string; numpages: number };
  try {
    data = await pdfParse(buffer, { max: 0 });
  } catch {
    issues.push({
      type: "parse-error",
      severity: "error",
      message: "PDF cannot be opened — it may be password-protected or corrupted.",
      suggestion:
        "Remove password protection, or re-export your resume as PDF from Word, Google Docs, or LibreOffice.",
    });
    return issues;
  }

  const text = data.text.trim();

  // ── Critical: no text layer ─────────────────────────────────────────────────
  if (text.length < 100) {
    issues.push({
      type: "no-text-layer",
      severity: "error",
      message: "PDF has no readable text layer — it appears to be image-only or scanned.",
      suggestion:
        "This is the #1 ATS killer. Open your resume in Word, Google Docs, or LibreOffice and export it as PDF (File → Export/Save as PDF). Do NOT print to PDF or scan a paper copy.",
    });
    return issues;
  }

  // ── Warning: very little text (partial image layout) ───────────────────────
  if (text.length < 400) {
    issues.push({
      type: "minimal-text",
      severity: "warning",
      message: "PDF has very little readable text — some content may be in images.",
      suggestion:
        "Make sure all key content (skills, experience, education) is real text, not placed inside images or decorative graphics. ATS systems skip image content entirely.",
    });
  }

  // ── Warning: more than 2 pages ──────────────────────────────────────────────
  if (data.numpages > 2) {
    issues.push({
      type: "too-long",
      severity: "warning",
      message: `Resume is ${data.numpages} pages — most ATS systems and recruiters prefer 1–2 pages.`,
      suggestion:
        "Condense by removing roles older than 10–12 years, cutting verbose descriptions, and summarising early-career positions.",
    });
  }

  return issues;
}
