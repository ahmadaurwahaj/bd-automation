"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { PdfPreview } from "./PdfPreview";
import { CVSectionEditor } from "./CVSectionEditor";

interface CVEditorProps {
  initialContent?: string;
  streaming?: boolean;
  streamingText?: string;
  jobId?: string;
  baseCVContent?: string;        // raw text of the uploaded base CV
  readOnly?: boolean;
  onContentChange?: (v: string) => void;
}

type Tab = "structured" | "pdf";

export function CVEditor({
  initialContent = "",
  streaming = false,
  streamingText,
  jobId,
  baseCVContent = "",
  readOnly = false,
  onContentChange,
}: CVEditorProps) {
  const preRef = useRef<HTMLPreElement>(null);
  const [tab, setTab] = useState<Tab>("structured");
  // Track whether we already auto-switched after the current craft run so
  // subsequent edits (which also change currentContent) don't force the tab.
  const hasAutoSwitchedRef = useRef(false);

  // Current content: prefer live stream, then persisted initial
  const currentContent = streamingText ?? initialContent ?? "";

  // Auto-scroll raw text during streaming
  useEffect(() => {
    if (streaming && preRef.current) {
      preRef.current.scrollTop = preRef.current.scrollHeight;
    }
  }, [streaming, streamingText]);

  // Tab auto-management removed since we only have editor and pdf tabs.
  // The Editor tab will safely handle rendering while streaming.

  const charCount = currentContent.length;
  const hasContent = !!currentContent;

  // Tab button helper
  const TabBtn = ({ id, label }: { id: Tab; label: string }) => (
    <button
      onClick={() => setTab(id)}
      disabled={id !== "structured" && !hasContent}
      className="px-4 py-3 transition-colors disabled:opacity-30"
      style={{
        borderBottom: tab === id ? "2px solid var(--accent)" : "2px solid transparent",
        color:        tab === id ? "var(--fg)" : "var(--muted)",
        background:   "transparent",
        fontSize: 13, fontWeight: tab === id ? 600 : 500, outline: "none", cursor: "pointer",
      }}
    >
      {label}
    </button>
  );

  return (
    <div className="flex flex-col h-full">
      {/* Header bar */}
      <div
        className="flex items-center justify-between px-4 flex-shrink-0"
        style={{ borderBottom: "1px solid var(--border)", background: "var(--surface)" }}
      >
        {/* Tab switcher */}
        <div className="flex items-center">
          <TabBtn id="structured" label="Editor" />
          <TabBtn id="pdf"        label="PDF Preview" />
        </div>

        <div className="flex items-center gap-4 pr-2">
          {streaming && (
            <span
              className="text-xs font-semibold flex items-center gap-1.5 animate-pulse"
              style={{ color: "var(--accent)" }}
            >
              <Loader2 size={13} className="animate-spin" />
              AI generating…
            </span>
          )}
          <span className="text-xs" style={{ color: "var(--muted)", fontWeight: 500 }}>
            {charCount.toLocaleString()} chars
          </span>
        </div>
      </div>

      {/* Content area */}
      <div className="flex-1 overflow-hidden relative">

        {/* ── Editor tab ──────────────────────────────────────────────────── */}
        <div
          className="absolute inset-0 overflow-y-auto"
          style={{ display: tab === "structured" ? "block" : "none" }}
        >
          {hasContent ? (
            <CVSectionEditor
              content={currentContent}
              onChange={onContentChange}
              readOnly={readOnly}
              baseCVContent={baseCVContent}
            />
          ) : (
            <div className="p-8">
              <p className="text-sm" style={{ color: "var(--muted)", fontWeight: 500 }}>
                {streaming ? "Crafting your CV..." : "Click \"Craft CV\" to generate a tailored CV."}
              </p>
            </div>
          )}
        </div>

        {/* ── PDF Preview tab ─────────────────────────────────────────────── */}
        {tab === "pdf" && (
          <div className="absolute inset-0">
            {hasContent && jobId ? (
              <PdfPreview
                url="/api/cv/preview"
                postData={{ content: currentContent, jobId }}
                height="100%"
                className="h-full border-0"
              />
            ) : (
              <div className="p-8">
                <p className="text-sm" style={{ color: "var(--muted)", fontWeight: 500 }}>
                  Craft a CV first to preview the PDF.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div
        className="px-6 py-2 flex items-center justify-between flex-shrink-0"
        style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}
      >
        <span style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
          {readOnly ? "Read-only · Applied" : "Powered by Claude AI"}
        </span>
        {!streaming && hasContent && tab === "structured" && !readOnly && (
          <span style={{ fontSize: 12, fontWeight: 500, color: "var(--muted)" }}>
            Edits update the PDF automatically when you switch to PDF Preview
          </span>
        )}
      </div>
    </div>
  );
}
