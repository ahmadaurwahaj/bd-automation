// ─── PDF text injection (layout-preserving) ───────────────────────────────────
//
// Strategy: diff original extracted text against LLM-rewritten text → build a
// line-level replacement map → walk every page's content streams and swap
// matching literal / hex-encoded text runs in-place.
//
// Preserves fonts, positions, colours, graphics — only text bytes change.
// Supported encodings: Latin-1 / WinAnsi literal strings and hex strings.
// CID/composite-font streams (some Word exports) are skipped safely.

import {
  PDFDocument,
  PDFStream,
  PDFRawStream,
  PDFName,
  PDFArray,
  PDFRef,
  PDFNumber,
} from "pdf-lib";
import { inflateSync, deflateSync } from "zlib";
import { diffLines } from "diff";

// ── PDF string helpers ─────────────────────────────────────────────────────────

function escapePdfLiteral(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/\r/g, "\\r")
    .replace(/\n/g, "\\n");
}

function unescapePdfLiteral(raw: string): string {
  return raw
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\\\/g, "\\")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")");
}

function hexToText(hex: string): string {
  const clean = hex.replace(/\s/g, "");
  let result = "";
  for (let i = 0; i + 1 < clean.length; i += 2) {
    result += String.fromCharCode(parseInt(clean.slice(i, i + 2), 16));
  }
  return result;
}

function textToHex(text: string): string {
  return Array.from(text)
    .map((c) => c.charCodeAt(0).toString(16).padStart(2, "0"))
    .join("");
}

// ── Build line-level replacement map from diff ────────────────────────────────
//
// Pairs each "removed" chunk with the immediately following "added" chunk.
// Lines shorter than 5 chars are skipped to avoid spurious matches on
// headers, bullets, and page numbers.

function buildReplacementMap(
  originalText: string,
  newText: string
): Map<string, string> {
  const map = new Map<string, string>();
  const changes = diffLines(originalText, newText, { ignoreWhitespace: true });

  let pendingRemovals: string[] = [];

  for (const change of changes) {
    if (change.removed) {
      pendingRemovals = change.value
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l.length >= 5);
    } else if (change.added) {
      const additions = change.value
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);

      const len = Math.min(pendingRemovals.length, additions.length);
      for (let i = 0; i < len; i++) {
        if (pendingRemovals[i] !== additions[i]) {
          map.set(pendingRemovals[i], additions[i]);
        }
      }
      pendingRemovals = [];
    } else {
      pendingRemovals = [];
    }
  }

  return map;
}

// ── Apply replacements inside a single BT…ET text block ───────────────────────

function processTextBlock(
  block: string,
  map: Map<string, string>
): { out: string; count: number } {
  let out = block;
  let count = 0;

  // 1. Literal strings:  (text) Tj
  out = out.replace(/\(([^)\\]|\\.)*\)\s*Tj/g, (match) => {
    const closeParen = match.lastIndexOf(")");
    const rawContent = match.slice(1, closeParen);
    const decoded = unescapePdfLiteral(rawContent).trim();
    const replacement = decoded.length >= 5 ? map.get(decoded) : undefined;
    if (replacement !== undefined) {
      count++;
      return `(${escapePdfLiteral(replacement)})${match.slice(closeParen + 1)}`;
    }
    return match;
  });

  // 2. Hex strings:  <hexhex> Tj
  out = out.replace(/<([0-9a-fA-F\s]*)>\s*Tj/g, (match, hex) => {
    const decoded = hexToText(hex).trim();
    const replacement = decoded.length >= 5 ? map.get(decoded) : undefined;
    if (replacement !== undefined) {
      count++;
      const afterAngle = match.slice(match.indexOf(">") + 1);
      return `<${textToHex(replacement)}>${afterAngle}`;
    }
    return match;
  });

  return { out, count };
}

// ── Apply replacements to a whole decompressed content stream string ──────────

function processStreamContent(
  content: string,
  map: Map<string, string>
): { result: string; applied: number } {
  if (map.size === 0) return { result: content, applied: 0 };

  let result = content;
  let applied = 0;

  result = result.replace(/BT([\s\S]*?)ET/g, (_full, inner) => {
    const { out, count } = processTextBlock(inner, map);
    applied += count;
    return `BT${out}ET`;
  });

  return { result, applied };
}

// ── Replace a stream's content in the PDF context ────────────────────────────
//
// pdf-lib doesn't expose a mutable setContents API on PDFStream, so we:
// 1. Clone the stream's dict
// 2. Build a new PDFRawStream with modified content
// 3. Reassign the original ref in the context

function replaceStream(
  stream: PDFStream,
  ref: PDFRef,
  newBytes: Uint8Array,
  context: PDFDocument["context"]
): void {
  const dict = stream.dict.clone(context);
  dict.set(PDFName.of("Filter"), PDFName.of("FlateDecode"));
  dict.set(PDFName.of("Length"), PDFNumber.of(newBytes.byteLength));
  const newStream = PDFRawStream.of(dict, newBytes);
  context.assign(ref, newStream);
}

// ── Process a single content stream ref ───────────────────────────────────────

function processRef(
  ref: PDFRef,
  map: Map<string, string>,
  pdfDoc: PDFDocument
): number {
  const obj = pdfDoc.context.lookup(ref);
  if (!(obj instanceof PDFStream)) return 0;

  const stream = obj;
  const dict = stream.dict;
  const filterRef = dict.get(PDFName.of("Filter"));
  const rawBytes = stream.getContents();

  let content: Buffer;
  let wasCompressed = false;

  if (filterRef) {
    const filterStr = filterRef.toString();
    if (filterStr.includes("FlateDecode")) {
      try {
        content = inflateSync(Buffer.from(rawBytes));
        wasCompressed = true;
      } catch {
        return 0; // Cannot decompress; skip safely
      }
    } else {
      return 0; // Unsupported filter; skip safely
    }
  } else {
    content = Buffer.from(rawBytes);
  }

  const { result, applied } = processStreamContent(content.toString("latin1"), map);
  if (applied === 0) return 0;

  const resultBuf = Buffer.from(result, "latin1");
  const newBytes = wasCompressed ? deflateSync(resultBuf) : resultBuf;

  replaceStream(stream, ref, new Uint8Array(newBytes), pdfDoc.context);
  return applied;
}

// ── Main export ────────────────────────────────────────────────────────────────

export interface InjectResult {
  buffer: Buffer;
  /** How many individual text runs were replaced */
  appliedCount: number;
  /** How many distinct line-level changes were in the diff */
  totalChanges: number;
}

export async function injectRewrittenContentPDF(
  originalPdfBuffer: Buffer,
  originalText: string,
  newText: string
): Promise<InjectResult> {
  const map = buildReplacementMap(originalText, newText);

  if (map.size === 0) {
    return { buffer: originalPdfBuffer, appliedCount: 0, totalChanges: 0 };
  }

  const pdfDoc = await PDFDocument.load(originalPdfBuffer, {
    ignoreEncryption: true,
  });

  let totalApplied = 0;

  for (const page of pdfDoc.getPages()) {
    const contentsRef = page.node.get(PDFName.of("Contents"));
    if (!contentsRef) continue;

    if (contentsRef instanceof PDFArray) {
      for (let i = 0; i < contentsRef.size(); i++) {
        const item = contentsRef.get(i);
        if (item instanceof PDFRef) {
          totalApplied += processRef(item, map, pdfDoc);
        }
      }
    } else if (contentsRef instanceof PDFRef) {
      totalApplied += processRef(contentsRef, map, pdfDoc);
    }
  }

  const saved = await pdfDoc.save({ updateFieldAppearances: false });
  return {
    buffer: Buffer.from(saved),
    appliedCount: totalApplied,
    totalChanges: map.size,
  };
}
