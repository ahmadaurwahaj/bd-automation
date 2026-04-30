/**
 * ATS-safe PDF CV template generator — built on pdf-lib.
 *
 * Design principles:
 *  • Single-column layout throughout (ATS scanners hate multi-column)
 *  • Only standard embedded fonts (Helvetica family) — no custom font files required
 *  • No graphics, icons, or image-based text in body sections
 *  • Optional headshot in the header only (safe placement for ATS)
 *  • All text is selectable / searchable
 *  • Horizontal rules between sections for visual separation
 *  • Auto-pagination — content flows to new pages as needed
 */

import {
  PDFDocument,
  PDFPage,
  PDFFont,
  StandardFonts,
  rgb,
  RGB,
} from "pdf-lib";
import type { CVTemplateInput, ExperienceEntry, EducationEntry, CVSkills, LanguageEntry } from "./cv-types";

// ── Page geometry ────────────────────────────────────────────────────────────
const PAGE_W = 595.28;   // A4 width  (points)
const PAGE_H = 841.89;   // A4 height (points)
const ML = 50;           // left margin
const MR = 50;           // right margin
const MT = 42;           // top margin
const MB = 36;           // bottom margin
const CW = PAGE_W - ML - MR; // content width (495.28 pt)

// ── Colours (all near-black; no colour dependencies for ATS) ─────────────────
const C_BLACK  = rgb(0.05, 0.05, 0.05);
const C_DARK   = rgb(0.15, 0.15, 0.15);
const C_MID    = rgb(0.35, 0.35, 0.35);
const C_RULE   = rgb(0.70, 0.70, 0.70);

// ── Font sizes ───────────────────────────────────────────────────────────────
const FS_NAME    = 22;
const FS_HEAD    = 10.5;
const FS_CONTACT = 8.5;
const FS_SEC     = 10;    // section header
const FS_BODY    = 9.5;
const FS_SMALL   = 8.5;

// ── Line heights ─────────────────────────────────────────────────────────────
const LH_NAME    = 28;
const LH_HEAD    = 15;
const LH_CONTACT = 13;
const LH_SEC     = 14;
const LH_BODY    = 14;
const LH_SMALL   = 13;
const GAP_SECTION = 10;   // space before section header
const GAP_ENTRY   = 8;    // space between entries

// ── Context passed around internally ─────────────────────────────────────────
interface Ctx {
  doc: PDFDocument;
  regular: PDFFont;
  bold: PDFFont;
  italic: PDFFont;
  boldItalic: PDFFont;
  pages: PDFPage[];
  page: PDFPage;
  y: number;   // current Y (from bottom of page)
}

// ── Utility: sanitise text for WinAnsi (Helvetica) encoding ─────────────────
// pdf-lib standard fonts use Windows-1252. Characters outside that set throw.
function sanitize(text: string): string {
  if (!text) return "";
  return text
    // Smart quotes → straight quotes
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    // Dashes
    .replace(/\u2013/g, "-")   // en dash
    .replace(/\u2014/g, "--")  // em dash
    .replace(/\u2015/g, "--")  // horizontal bar
    // Ellipsis
    .replace(/\u2026/g, "...")
    // Bullets / dots
    .replace(/\u2022/g, "*")
    .replace(/\u00B7/g, ".")
    .replace(/\u00B0/g, " deg")
    // Non-breaking / zero-width spaces
    .replace(/[\u00A0\u200B\u200C\u200D\uFEFF]/g, " ")
    // Trademark / copyright / registered
    .replace(/\u2122/g, "(TM)")
    .replace(/\u00AE/g, "(R)")
    .replace(/\u00A9/g, "(C)")
    // Arrows
    .replace(/\u2192/g, "->")
    .replace(/\u2190/g, "<-")
    .replace(/\u21D2/g, "=>")
    // Any remaining non-latin-1 characters — drop them
    // (WinAnsi covers 0x00-0xFF; keep those, strip the rest)
    .replace(/[^\x00-\xFF]/g, "");
}

// ── Utility: word-wrap ───────────────────────────────────────────────────────
function wrapText(font: PDFFont, text: string, maxW: number, size: number): string[] {
  if (!text) return [];
  const safe = sanitize(text);
  const lines: string[] = [];
  for (const paragraph of safe.split("\n")) {
    const words = paragraph.split(" ").filter(Boolean);
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxW) {
        line = candidate;
      } else {
        if (line) lines.push(line);
        // If single word is wider than maxW, push it anyway
        line = word;
      }
    }
    if (line) lines.push(line);
    if (!paragraph.trim()) lines.push(""); // preserve blank line between paragraphs
  }
  return lines;
}

// ── Utility: check if we need a new page ─────────────────────────────────────
function ensureSpace(ctx: Ctx, needed: number): Ctx {
  if (ctx.y - needed < MB) {
    const page = ctx.doc.addPage([PAGE_W, PAGE_H]);
    ctx.pages.push(page);
    ctx.page = page;
    ctx.y = PAGE_H - MT;
  }
  return ctx;
}

// ── Utility: draw one line of text ───────────────────────────────────────────
function drawLine(
  ctx: Ctx,
  text: string,
  x: number,
  font: PDFFont,
  size: number,
  color: RGB = C_DARK,
  rightText?: string,       // optional right-aligned text on the same line
  rightFont?: PDFFont,
  rightSize?: number,
) {
  const safeText = sanitize(text);
  if (safeText) ctx.page.drawText(safeText, { x, y: ctx.y, size, font, color });
  if (rightText && rightFont && rightSize) {
    const safeRight = sanitize(rightText);
    const rw = rightFont.widthOfTextAtSize(safeRight, rightSize);
    ctx.page.drawText(safeRight, {
      x: ML + CW - rw,
      y: ctx.y,
      size: rightSize,
      font: rightFont,
      color: C_MID,
    });
  }
}

// ── Utility: draw wrapped block; returns number of lines drawn ────────────────
function drawWrapped(
  ctx: Ctx,
  text: string,
  x: number,
  maxW: number,
  font: PDFFont,
  size: number,
  lh: number,
  color: RGB = C_DARK,
  indent = 0,
): number {
  const lines = wrapText(font, text, maxW - indent, size);
  for (const line of lines) {
    ctx = ensureSpace(ctx, lh);
    ctx.page.drawText(line, { x: x + indent, y: ctx.y, size, font, color });
    ctx.y -= lh;
  }
  return lines.length;
}

// ── Section header + horizontal rule ─────────────────────────────────────────
function drawSectionHeader(ctx: Ctx, title: string): Ctx {
  ctx = ensureSpace(ctx, GAP_SECTION + LH_SEC + 4 + 6);
  ctx.y -= GAP_SECTION;

  // Label
  drawLine(ctx, title.toUpperCase(), ML, ctx.bold, FS_SEC, C_BLACK);
  ctx.y -= LH_SEC;

  // Rule
  ctx.page.drawLine({
    start: { x: ML, y: ctx.y + 4 },
    end:   { x: ML + CW, y: ctx.y + 4 },
    thickness: 0.5,
    color: C_RULE,
  });
  ctx.y -= 6;

  return ctx;
}

// ── SECTION: Header (name + contact + optional photo) ────────────────────────
async function drawHeader(ctx: Ctx, input: CVTemplateInput): Promise<Ctx> {
  const { fullName, headline, email, phone, location, linkedinUrl, githubUrl, portfolioUrl } = input;

  let photoW = 0;
  const photoH = 90;
  const photoGap = 14;

  // Embed photo if provided
  if (input.photoBuffer && input.photoBuffer.length > 0) {
    try {
      const img = input.photoIsJpeg
        ? await ctx.doc.embedJpg(input.photoBuffer)
        : await ctx.doc.embedPng(input.photoBuffer);

      // Scale to fit within 72×90pt box
      const scale = Math.min(72 / img.width, 90 / img.height);
      photoW = Math.round(img.width * scale);
      const scaledH = Math.round(img.height * scale);
      const photoX = ML + CW - photoW;
      const photoY = ctx.y - scaledH + 4;

      ctx.page.drawImage(img, { x: photoX, y: photoY, width: photoW, height: scaledH });
    } catch {
      photoW = 0; // photo failed — continue without it
    }
  }

  const textW = photoW > 0 ? CW - photoW - photoGap : CW;

  // Name
  ctx = ensureSpace(ctx, LH_NAME);
  const nameLines = wrapText(ctx.bold, fullName, textW, FS_NAME);
  for (const l of nameLines) {
    drawLine(ctx, l, ML, ctx.bold, FS_NAME, C_BLACK);
    ctx.y -= LH_NAME;
  }

  // Headline
  if (headline) {
    ctx = ensureSpace(ctx, LH_HEAD);
    drawLine(ctx, headline, ML, ctx.italic, FS_HEAD, C_MID);
    ctx.y -= LH_HEAD;
  }

  ctx.y -= 4;

  // Contact line 1: email | phone | location
  const contactParts1 = [email, phone, location].filter(Boolean) as string[];
  if (contactParts1.length) {
    ctx = ensureSpace(ctx, LH_CONTACT);
    drawLine(ctx, contactParts1.join("   |   "), ML, ctx.regular, FS_CONTACT, C_MID);
    ctx.y -= LH_CONTACT;
  }

  // Contact line 2: linkedin | github | portfolio
  const cleanUrl = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "");
  const contactParts2 = [linkedinUrl, githubUrl, portfolioUrl]
    .filter(Boolean)
    .map((u) => cleanUrl(u!));
  if (contactParts2.length) {
    ctx = ensureSpace(ctx, LH_CONTACT);
    drawLine(ctx, contactParts2.join("   |   "), ML, ctx.regular, FS_CONTACT, C_MID);
    ctx.y -= LH_CONTACT;
  }

  // Ensure y is below photo bottom if photo is taller than text
  const photoBottomY = PAGE_H - MT - photoH - 6;
  if (photoW > 0 && ctx.y > photoBottomY) {
    ctx.y = photoBottomY;
  }

  ctx.y -= 6;

  // Full-width rule under header
  ctx.page.drawLine({
    start: { x: ML, y: ctx.y },
    end:   { x: ML + CW, y: ctx.y },
    thickness: 1,
    color: C_RULE,
  });
  ctx.y -= 10;

  return ctx;
}

// ── SECTION: Professional Summary ────────────────────────────────────────────
function drawSummary(ctx: Ctx, summary: string): Ctx {
  ctx = drawSectionHeader(ctx, "Professional Summary");
  // drawWrapped mutates ctx.y in place — no extra decrement needed
  drawWrapped(ctx, summary, ML, CW, ctx.regular, FS_BODY, LH_BODY, C_DARK);
  return ctx;
}

// ── SECTION: Experience ───────────────────────────────────────────────────────
function drawExperience(ctx: Ctx, entries: ExperienceEntry[]): Ctx {
  if (!entries.length) return ctx;
  ctx = drawSectionHeader(ctx, "Experience");

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const dateStr = e.current
      ? `${e.startDate} – Present`
      : `${e.startDate} – ${e.endDate}`;

    // Gap between entries
    if (i > 0) ctx.y -= GAP_ENTRY;

    // Title (left) + date range (right)
    ctx = ensureSpace(ctx, LH_BODY + 2);
    drawLine(ctx, e.title, ML, ctx.bold, FS_BODY, C_BLACK, dateStr, ctx.regular, FS_SMALL);
    ctx.y -= LH_BODY + 2;

    // Company + location
    const companyLine = [e.company, e.location].filter(Boolean).join(", ");
    ctx = ensureSpace(ctx, LH_SMALL);
    drawLine(ctx, companyLine, ML, ctx.italic, FS_SMALL, C_MID);
    ctx.y -= LH_SMALL + 2;

    // Bullets
    for (const bullet of e.bullets) {
      const bulletText = bullet.replace(/^[•\-\*]\s*/, "").trim();
      const lines = wrapText(ctx.regular, bulletText, CW - 14, FS_BODY);
      for (let li = 0; li < lines.length; li++) {
        ctx = ensureSpace(ctx, LH_BODY);
        if (li === 0) {
          // Use plain ASCII hyphen as bullet (safer than •)
          ctx.page.drawText("-", { x: ML + 2, y: ctx.y, size: FS_BODY, font: ctx.regular, color: C_DARK });
        }
        const sl = sanitize(lines[li]);
        if (sl) ctx.page.drawText(sl, { x: ML + 14, y: ctx.y, size: FS_BODY, font: ctx.regular, color: C_DARK });
        ctx.y -= LH_BODY;
      }
    }
  }

  return ctx;
}

// ── SECTION: Education ────────────────────────────────────────────────────────
function drawEducation(ctx: Ctx, entries: EducationEntry[]): Ctx {
  if (!entries.length) return ctx;
  ctx = drawSectionHeader(ctx, "Education");

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (i > 0) ctx.y -= GAP_ENTRY;

    const degreeStr = [e.degree, e.field].filter(Boolean).join(" in ");
    const yearStr = [e.startYear, e.endYear].filter(Boolean).join(" – ");

    // Degree + year
    ctx = ensureSpace(ctx, LH_BODY + 2);
    drawLine(ctx, degreeStr, ML, ctx.bold, FS_BODY, C_BLACK, yearStr, ctx.regular, FS_SMALL);
    ctx.y -= LH_BODY + 2;

    // Institution + location
    const instLine = [e.institution, e.location].filter(Boolean).join(", ");
    ctx = ensureSpace(ctx, LH_SMALL);
    drawLine(ctx, instLine, ML, ctx.italic, FS_SMALL, C_MID);
    ctx.y -= LH_SMALL;

    if (e.grade) {
      ctx = ensureSpace(ctx, LH_SMALL);
      drawLine(ctx, `Grade: ${e.grade}`, ML, ctx.regular, FS_SMALL, C_MID);
      ctx.y -= LH_SMALL;
    }
  }

  return ctx;
}

// ── SECTION: Skills ───────────────────────────────────────────────────────────
function drawSkills(ctx: Ctx, skills: CVSkills): Ctx {
  const hasAny = skills.technical.length || skills.soft.length || skills.certifications.length;
  if (!hasAny) return ctx;

  ctx = drawSectionHeader(ctx, "Skills");

  function skillRow(label: string, items: string[]) {
    if (!items.length) return;
    const text = `${label}: ${items.join(", ")}`;
    const lines = wrapText(ctx.regular, text, CW, FS_BODY);
    for (let li = 0; li < lines.length; li++) {
      ctx = ensureSpace(ctx, LH_BODY);
      const font = li === 0 ? ctx.bold : ctx.regular;
      // Only the label part is bold on the first line
      if (li === 0) {
        const labelText = `${label}: `;
        const labelW = ctx.bold.widthOfTextAtSize(labelText, FS_BODY);
        ctx.page.drawText(sanitize(labelText), { x: ML, y: ctx.y, size: FS_BODY, font: ctx.bold, color: C_DARK });
        const rest = sanitize(lines[0].slice(labelText.length));
        if (rest) ctx.page.drawText(rest, { x: ML + labelW, y: ctx.y, size: FS_BODY, font: ctx.regular, color: C_DARK });
      } else {
        const sl = sanitize(lines[li]);
        if (sl) ctx.page.drawText(sl, { x: ML, y: ctx.y, size: FS_BODY, font: ctx.regular, color: C_DARK });
      }
      ctx.y -= LH_BODY;
    }
  }

  skillRow("Technical", skills.technical);
  skillRow("Soft Skills", skills.soft);
  skillRow("Certifications", skills.certifications);

  return ctx;
}

// ── SECTION: Languages ────────────────────────────────────────────────────────
function drawLanguages(ctx: Ctx, languages: LanguageEntry[]): Ctx {
  if (!languages.length) return ctx;
  ctx = drawSectionHeader(ctx, "Languages");

  const parts = languages.map((l) => `${sanitize(l.language)} (${sanitize(l.level)})`);
  const text = parts.join("   /   ");
  const lines = wrapText(ctx.regular, text, CW, FS_BODY);
  for (const line of lines) {
    ctx = ensureSpace(ctx, LH_BODY);
    const sl = sanitize(line);
    if (sl) ctx.page.drawText(sl, { x: ML, y: ctx.y, size: FS_BODY, font: ctx.regular, color: C_DARK });
    ctx.y -= LH_BODY;
  }

  return ctx;
}

// ── Main entry point ──────────────────────────────────────────────────────────
export async function generateCVPdf(input: CVTemplateInput): Promise<Buffer> {
  const doc = await PDFDocument.create();

  // Embed standard fonts (no file dependencies, universally supported)
  const [regular, bold, italic, boldItalic] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaBold),
    doc.embedFont(StandardFonts.HelveticaOblique),
    doc.embedFont(StandardFonts.HelveticaBoldOblique),
  ]);

  const firstPage = doc.addPage([PAGE_W, PAGE_H]);

  let ctx: Ctx = {
    doc,
    regular,
    bold,
    italic,
    boldItalic,
    pages: [firstPage],
    page: firstPage,
    y: PAGE_H - MT,
  };

  // Set document metadata (helps ATS)
  doc.setTitle(input.fullName ? `CV — ${input.fullName}` : "Curriculum Vitae");
  doc.setAuthor(input.fullName ?? "");
  doc.setCreationDate(new Date());

  // Render sections in order
  ctx = await drawHeader(ctx, input);

  const { summary, experience, education, skills, languages } = input.sections;

  if (summary) ctx = drawSummary(ctx, summary);
  ctx = drawExperience(ctx, experience);
  ctx = drawEducation(ctx, education);
  ctx = drawSkills(ctx, skills);
  ctx = drawLanguages(ctx, languages);

  const bytes = await doc.save();
  return Buffer.from(bytes);
}
