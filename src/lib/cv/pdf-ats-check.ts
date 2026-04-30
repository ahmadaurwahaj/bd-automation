export interface PDFATSIssue {
  type: string;
  severity: "error" | "warning";
  message: string;
  suggestion: string;
}

async function getPdfParse(): Promise<
  (buf: Buffer, opts?: object) => Promise<{ text: string; numpages: number }>
> {
  // @ts-ignore
  const mod = (await import("pdf-parse/lib/pdf-parse.js")) as any;
  return mod.default ?? mod;
}

export async function checkPDFATSIssues(buffer: Buffer): Promise<PDFATSIssue[]> {
  const issues: PDFATSIssue[] = [];
  const pdfParse = await getPdfParse();

  let data: { text: string; numpages: number };
  try {
    data = await pdfParse(buffer, { max: 0 });
  } catch (err: any) {
    if (err.name === 'PasswordException' || err.message?.includes('assword')) {
      issues.push({
        type: "parse-error",
        severity: "error",
        message: "PDF is password-protected and cannot be analyzed.",
        suggestion: "Remove password protection and upload again.",
      });
      return issues;
    }
    
    issues.push({
      type: "parse-error",
      severity: "error",
      message: "PDF cannot be opened — it may be corrupted or invalid.",
      suggestion:
        "Re-export your resume as PDF from Word, Google Docs, or LibreOffice.",
    });
    return issues;
  }

  const text = data.text.trim();
  const numpages = data.numpages;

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
  if (numpages > 2) {
    issues.push({
      type: "too-long",
      severity: "warning",
      message: `Resume is ${numpages} pages — most ATS systems and recruiters prefer 1–2 pages.`,
      suggestion:
        "Condense by removing roles older than 10–12 years, cutting verbose descriptions, and summarising early-career positions.",
    });
  }

  return issues;
}
