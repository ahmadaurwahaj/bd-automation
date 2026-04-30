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

type Tab = "stream" | "structured" | "pdf";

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
  const [tab, setTab] = useState<Tab>("stream");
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

  // Tab auto-management: stream while crafting, editor once per craft complete.
  // Does NOT react to content changes caused by user edits.
  useEffect(() => {
    if (streaming) {
      setTab("stream");
      hasAutoSwitchedRef.current = false; // reset for next craft run
    } else if (currentContent && !hasAutoSwitchedRef.current) {
      hasAutoSwitchedRef.current = true;
      setTab("structured");
    }
  }, [streaming, currentContent]);

  const charCount = currentContent.length;
  const hasContent = !!currentContent;

  // Tab button helper
  const TabBtn = ({ id, label }: { id: Tab; label: string }) => (
    <button
      onClick={() => setTab(id)}
      disabled={id !== "stream" && !hasContent}
      className="px-4 py-2 text-[10px] font-mono uppercase tracking-widest transition-colors disabled:opacity-30"
      style={{
        borderBottom: tab === id ? "2px solid var(--accent)" : "2px solid transparent",
        color:        tab === id ? "var(--accent)" : "var(--muted)",
        background:   "transparent",
      }}
    >
      {label}
    </button>
  );

  return (
    <div className="flex flex-col h-full">
      {/* Header bar */}
      <div
        className="flex items-center justify-between px-4 border-b-2 flex-shrink-0"
        style={{ borderColor: "var(--border)", background: "var(--surface)" }}
      >
        {/* Tab switcher */}
        <div className="flex items-center">
          <TabBtn id="stream"     label="Raw" />
          <TabBtn id="structured" label="Editor" />
          <TabBtn id="pdf"        label="PDF Preview" />
        </div>

        <div className="flex items-center gap-4 pr-2">
          {streaming && (
            <span
              className="text-[10px] font-mono uppercase tracking-widest flex items-center gap-1.5 animate-pulse"
              style={{ color: "var(--accent)" }}
            >
              <Loader2 size={10} className="animate-spin" />
              AI generating…
            </span>
          )}
          <span className="text-[10px] font-mono" style={{ color: "var(--muted)" }}>
            {charCount.toLocaleString()} chars
          </span>
        </div>
      </div>

      {/* Content area */}
      <div className="flex-1 overflow-hidden relative">

        {/* ── Raw stream tab ──────────────────────────────────────────────── */}
        <div
          className="absolute inset-0"
          style={{ display: tab === "stream" ? "flex" : "none", flexDirection: "column" }}
        >
          <pre
            ref={preRef}
            className="flex-1 overflow-y-auto text-xs font-mono leading-relaxed whitespace-pre-wrap p-8 outline-none"
            style={{ color: "var(--fg)", background: "var(--bg)" }}
          >
            {currentContent || (
              <span style={{ color: "var(--muted)" }}>
                {streaming ? "Receiving AI response\u2026" : "Click \u201cCraft CV\u201d to generate a tailored CV."}
              </span>
            )}
          </pre>

          {streaming && (
            <div
              className="px-8 py-3 border-t-2 text-center text-[10px] font-mono flex-shrink-0"
              style={{ borderColor: "var(--border)", background: "var(--bg-2)", color: "var(--muted)" }}
            >
              Streaming — switch to Review tab once complete to verify your data.
            </div>
          )}
        </div>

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
              <p className="text-sm font-mono" style={{ color: "var(--muted)" }}>
                Craft a CV first to edit the content.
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
                <p className="text-sm font-mono" style={{ color: "var(--muted)" }}>
                  Craft a CV first to preview the PDF.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div
        className="px-6 py-2 flex items-center justify-between border-t-2 flex-shrink-0"
        style={{ borderColor: "var(--border)", background: "var(--surface)" }}
      >
        <span className="text-[10px] font-mono uppercase tracking-widest" style={{ color: "var(--muted)" }}>
          {readOnly ? "Read-only · Applied" : "Powered by Claude AI"}
        </span>
        {!streaming && hasContent && tab === "structured" && !readOnly && (
          <span className="text-[10px] font-mono" style={{ color: "var(--muted)" }}>
            Edits update the PDF automatically when you switch to PDF Preview
          </span>
        )}
      </div>
    </div>
  );
}
