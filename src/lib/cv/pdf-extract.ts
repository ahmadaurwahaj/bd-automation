// ─── PDF text extraction ──────────────────────────────────────────────────────
// Extracts plain text from a PDF buffer and normalises it for storage and LLM use.
// Uses pdf-parse locally — no LLM calls.

// pdf-parse is a CJS module; dynamic import + cast avoids ESM type mismatch.
async function getPdfParse(): Promise<
  (buf: Buffer, opts?: object) => Promise<{ text: string }>
> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  // @ts-ignore
  const mod = (await import("pdf-parse/lib/pdf-parse.js")) as any;
  return mod.default ?? mod;
}

export async function extractTextFromPDF(buffer: Buffer): Promise<string> {
  const pdfParse = await getPdfParse();
  const data = await pdfParse(buffer, { max: 0 });

  return data.text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\n{3,}/g, "\n\n") // collapse excessive blank lines
    .trim();
}
