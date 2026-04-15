import fs from "fs/promises";
import AdmZip from "adm-zip";

// ─── Strip markdown markers from a line of text ───────────────────────────────
// Removes **bold**, __bold__, *italic*, _italic_, leading #, leading bullets.

function stripMarkdown(text: string): string {
  return text
    .replace(/^#{1,6}\s+/, "")         // # headings
    .replace(/^[-*•]\s+/, "")          // - bullet / * bullet
    .replace(/\*\*(.+?)\*\*/g, "$1")   // **bold**
    .replace(/__(.+?)__/g, "$1")       // __bold__
    .replace(/\*(.+?)\*/g, "$1")       // *italic*
    .replace(/_(.+?)_/g, "$1")         // _italic_
    .replace(/`(.+?)`/g, "$1")         // `code`
    .trim();
}

// ─── XML helpers ─────────────────────────────────────────────────────────────

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function getParagraphText(paraXml: string): string {
  let text = "";
  for (const m of paraXml.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)) {
    text += m[1];
  }
  return text;
}

function isHeaderParagraph(paraXml: string): boolean {
  if (/<w:pStyle\s+w:val="[^"]*[Hh]eading[^"]*"/.test(paraXml)) return true;
  if (/<w:pStyle\s+w:val="[^"]*[Tt]itle[^"]*"/.test(paraXml)) return true;

  const text = getParagraphText(paraXml).trim();
  if (!text || text.length > 80) return false;

  // All-caps short text (section header pattern)
  if (text === text.toUpperCase() && text.length > 1) return true;

  // All runs are bold
  const runs = [...paraXml.matchAll(/<w:r(?:\s[^>]*)?>[\s\S]*?<\/w:r>/g)];
  if (runs.length > 0 && runs.every((r) => r[0].includes("<w:b/") || r[0].includes("<w:b "))) {
    return true;
  }

  return false;
}

// Replace the text content of a paragraph while preserving all XML formatting.
// Strategy: put all new text into the first <w:t>, blank out the rest.
function replaceParagraphText(paraXml: string, newText: string): string {
  const escaped = escapeXml(newText);
  let firstReplaced = false;

  let result = paraXml.replace(/<w:t(?:(\s[^>]*)?)>([^<]*)<\/w:t>/g, (_match, attrs, _content) => {
    if (!firstReplaced) {
      firstReplaced = true;
      const spaceAttr = newText.includes("  ") ? ' xml:space="preserve"' : (attrs ?? "");
      return `<w:t${spaceAttr}>${escaped}</w:t>`;
    }
    return `<w:t></w:t>`;
  });

  if (!firstReplaced) {
    result = result.replace(/<\/w:r>/, `<w:t>${escaped}</w:t></w:r>`);
  }

  return result;
}

// ─── Markdown section parser ──────────────────────────────────────────────────

interface Section {
  header: string;  // stripped header text (empty = pre-header block)
  lines: string[]; // stripped content lines
}

function parseMarkdownSections(markdown: string): Section[] {
  const sections: Section[] = [];
  let current: Section | null = null;

  for (const rawLine of markdown.split("\n")) {
    const line = rawLine.trimEnd();

    // Detect heading: ## SECTION or **SECTION** on its own line
    const headingMatch =
      line.match(/^#{1,3}\s+(.+)/) ||
      line.match(/^\*\*([A-Z][A-Z\s&/]{2,})\*\*\s*$/) ||
      line.match(/^__([A-Z][A-Z\s&/]{2,})__\s*$/);

    if (headingMatch) {
      if (current) sections.push(current);
      current = { header: stripMarkdown(headingMatch[1].trim()), lines: [] };
    } else {
      if (!current) current = { header: "", lines: [] };
      const stripped = stripMarkdown(line);
      if (stripped) {
        current.lines.push(stripped);
      }
    }
  }

  if (current) sections.push(current);
  return sections.filter((s) => s.header || s.lines.length > 0);
}

// ─── Fuzzy header matching ────────────────────────────────────────────────────

function normalise(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function findSectionStart(
  paraTexts: string[],
  headerIndices: number[],
  sectionHeader: string
): number {
  if (!sectionHeader) return 0;

  const target = normalise(sectionHeader);
  let bestIdx = -1;
  let bestScore = 0;

  for (const idx of headerIndices) {
    const pt = normalise(paraTexts[idx]);
    const score =
      pt === target ? 1.0 :
      pt.includes(target) || target.includes(pt) ? 0.8 :
      0;

    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  }

  return bestScore >= 0.8 ? bestIdx : -1;
}

// ─── Main export ─────────────────────────────────────────────────────────────

export async function injectRewrittenContent(
  originalDocxPath: string,
  rewrittenMarkdown: string,
  outputPath: string
): Promise<void> {
  const fileBuffer = await fs.readFile(originalDocxPath);
  const zip = new AdmZip(fileBuffer);

  const docEntry = zip.getEntry("word/document.xml");
  if (!docEntry) throw new Error("word/document.xml not found in docx");

  const docXml = docEntry.getData().toString("utf8");

  // Split into paragraphs
  const paraXmls: string[] = [];
  for (const m of docXml.matchAll(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g)) {
    paraXmls.push(m[0]);
  }
  const paraTexts = paraXmls.map(getParagraphText);

  const headerIndices = paraXmls
    .map((xml, i) => (isHeaderParagraph(xml) ? i : -1))
    .filter((i) => i >= 0);

  const mdSections = parseMarkdownSections(rewrittenMarkdown);

  // Build replacement map: paragraph index → new plain text
  const replacements = new Map<number, string>();

  for (const section of mdSections) {
    if (!section.header) {
      // Pre-header block (name, contact, title lines at top)
      const preHeaderParas = paraXmls
        .map((_, i) => i)
        .filter((i) => !headerIndices.includes(i) && i < (headerIndices[0] ?? Infinity))
        .slice(0, section.lines.length);

      section.lines.forEach((line, li) => {
        if (li < preHeaderParas.length) {
          replacements.set(preHeaderParas[li], line);
        }
      });
      continue;
    }

    const matchIdx = findSectionStart(paraTexts, headerIndices, section.header);
    if (matchIdx < 0) continue;

    // Content paragraphs: between this header and the next
    const nextHeaderIdx = headerIndices.find((i) => i > matchIdx) ?? paraXmls.length;
    const contentParaIndices = paraXmls
      .map((_, i) => i)
      .filter((i) => i > matchIdx && i < nextHeaderIdx && !headerIndices.includes(i));

    section.lines.forEach((line, li) => {
      if (li < contentParaIndices.length) {
        replacements.set(contentParaIndices[li], line);
      } else if (contentParaIndices.length > 0) {
        // Overflow: append to last para separated by a space
        const lastIdx = contentParaIndices[contentParaIndices.length - 1];
        const existing = replacements.get(lastIdx) ?? paraTexts[lastIdx];
        replacements.set(lastIdx, existing + " " + line);
      }
    });

    // Clear excess original paragraphs
    for (let li = section.lines.length; li < contentParaIndices.length; li++) {
      replacements.set(contentParaIndices[li], "");
    }
  }

  // Apply replacements (reverse order to keep string positions stable)
  let updatedXml = docXml;
  const sortedIndices = [...replacements.keys()].sort((a, b) => b - a);

  for (const idx of sortedIndices) {
    const original = paraXmls[idx];
    const newText = replacements.get(idx) ?? "";
    const updated = replaceParagraphText(original, newText);

    const pos = updatedXml.indexOf(original);
    if (pos >= 0) {
      updatedXml = updatedXml.slice(0, pos) + updated + updatedXml.slice(pos + original.length);
    }
  }

  zip.updateFile("word/document.xml", Buffer.from(updatedXml, "utf8"));

  await new Promise<void>((resolve, reject) => {
    try { zip.writeZip(outputPath); resolve(); }
    catch (err) { reject(err); }
  });
}
