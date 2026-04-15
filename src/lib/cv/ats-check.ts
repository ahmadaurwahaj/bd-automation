export interface ATSIssue {
  type: string;
  severity: "error" | "warning";
  message: string;
  suggestion: string;
}

export function checkATSIssues(documentXml: string): ATSIssue[] {
  const issues: ATSIssue[] = [];

  // Text boxes: w:txbxContent present → error
  if (documentXml.includes("w:txbxContent")) {
    issues.push({
      type: "text-box",
      severity: "error",
      message: "CV contains text boxes.",
      suggestion:
        "Remove text boxes and replace with regular paragraphs. Text boxes are invisible to most ATS systems.",
    });
  }

  // Multi-column: w:cols with w:num > 1 → error
  const colsMatch = documentXml.match(/<w:cols[^>]*w:num="(\d+)"/);
  if (colsMatch && parseInt(colsMatch[1], 10) > 1) {
    issues.push({
      type: "multi-column",
      severity: "error",
      message: `CV uses a ${colsMatch[1]}-column layout.`,
      suggestion:
        "Switch to a single-column layout. Multi-column layouts confuse ATS parsers and cause content to be read out of order.",
    });
  }

  // Floating images: wp:anchor + a:blip → warning
  if (documentXml.includes("wp:anchor") && documentXml.includes("a:blip")) {
    issues.push({
      type: "floating-image",
      severity: "warning",
      message: "CV contains floating (anchored) images.",
      suggestion:
        "Replace floating images with inline images or remove them entirely. Floating images can displace text in ATS parsing.",
    });
  }

  // Layout tables: w:tbl → warning
  if (documentXml.includes("<w:tbl")) {
    issues.push({
      type: "table",
      severity: "warning",
      message: "CV contains tables.",
      suggestion:
        "Avoid tables for layout. Some ATS systems skip table content or read cells in the wrong order.",
    });
  }

  return issues;
}
