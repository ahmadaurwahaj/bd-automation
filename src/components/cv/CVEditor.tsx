"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles, X, GitCompare, FileText } from "lucide-react";
import { diffLines, Change } from "diff";

interface CVEditorProps {
  initialContent?: string;
  onContentChange?: (text: string) => void;
  streaming?: boolean;
  streamingText?: string;
  baseCVContent?: string;
  readOnly?: boolean;
}

export function CVEditor({
  initialContent = "",
  onContentChange,
  streaming,
  streamingText,
  baseCVContent,
  readOnly = false,
}: CVEditorProps) {
  const preRef = useRef<HTMLPreElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [showAiBanner, setShowAiBanner] = useState(false);
  const [activeTab, setActiveTab] = useState<"editor" | "changes">("editor");
  const prevStreamingRef = useRef(streaming);

  // Auto-scroll during streaming
  useEffect(() => {
    if (streaming && preRef.current) {
      preRef.current.scrollTop = preRef.current.scrollHeight;
    }
  }, [streaming, streamingText]);

  // When streaming ends, sync textarea and show AI banner
  useEffect(() => {
    if (!streaming && textareaRef.current && streamingText !== undefined) {
      textareaRef.current.value = streamingText;
    }
    if (prevStreamingRef.current && !streaming && streamingText) {
      setShowAiBanner(true);
    }
    prevStreamingRef.current = streaming;
  }, [streaming, streamingText]);

  const currentContent = streaming
    ? (streamingText ?? "")
    : (textareaRef.current?.value ?? streamingText ?? initialContent ?? "");

  const charCount = currentContent.length;

  const hasDiff = !streaming && !!baseCVContent && !!streamingText;
  const diffChanges: Change[] = hasDiff ? diffLines(baseCVContent!, streamingText!) : [];
  const addedLines = diffChanges.filter((c) => c.added).reduce((n, c) => n + c.count!, 0);
  const removedLines = diffChanges.filter((c) => c.removed).reduce((n, c) => n + c.count!, 0);

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div
        className="flex items-center gap-2 px-4 py-2 border-b-2 flex-shrink-0"
        style={{ borderColor: "var(--border)", background: "var(--surface)" }}
      >
        {/* Tabs */}
        <button
          onClick={() => setActiveTab("editor")}
          className="flex items-center gap-1.5 px-3 py-1 text-xs font-mono border-2 transition-colors"
          style={{
            borderColor: activeTab === "editor" ? "var(--accent)" : "var(--border)",
            color: activeTab === "editor" ? "var(--accent)" : "var(--muted)",
            background: activeTab === "editor" ? "var(--surface-2)" : "transparent",
          }}
        >
          <FileText size={11} /> Editor
        </button>

        {hasDiff && (
          <button
            onClick={() => setActiveTab("changes")}
            className="flex items-center gap-1.5 px-3 py-1 text-xs font-mono border-2 transition-colors"
            style={{
              borderColor: activeTab === "changes" ? "var(--accent)" : "var(--border)",
              color: activeTab === "changes" ? "var(--accent)" : "var(--muted)",
              background: activeTab === "changes" ? "var(--surface-2)" : "transparent",
            }}
          >
            <GitCompare size={11} /> Changes
            {(addedLines > 0 || removedLines > 0) && (
              <span className="ml-1 font-mono text-xs">
                {addedLines > 0 && <span style={{ color: "var(--positive)" }}>+{addedLines}</span>}
                {addedLines > 0 && removedLines > 0 && " "}
                {removedLines > 0 && <span style={{ color: "var(--negative)" }}>-{removedLines}</span>}
              </span>
            )}
          </button>
        )}

        <div className="flex-1" />

        {readOnly && (
          <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>
            read-only
          </span>
        )}
        {streaming && (
          <span className="text-xs font-mono animate-pulse" style={{ color: "var(--accent)" }}>
            ● Crafting...
          </span>
        )}
        <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>
          {charCount.toLocaleString()} chars
        </span>
      </div>

      {/* AI-generated banner */}
      {showAiBanner && !streaming && activeTab === "editor" && (
        <div
          className="flex items-center justify-between gap-3 px-4 py-2 border-b-2 border-l-4 flex-shrink-0"
          style={{ borderColor: "var(--border)", borderLeftColor: "var(--accent)", background: "var(--surface-2)" }}
        >
          <div className="flex items-center gap-2">
            <Sparkles size={12} style={{ color: "var(--accent)" }} />
            <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
              AI-generated — review and edit before exporting.{" "}
              {hasDiff && (
                <button
                  onClick={() => setActiveTab("changes")}
                  className="underline"
                  style={{ color: "var(--accent)" }}
                >
                  See what changed →
                </button>
              )}
            </p>
          </div>
          <button onClick={() => setShowAiBanner(false)} style={{ color: "var(--muted)" }}>
            <X size={12} />
          </button>
        </div>
      )}

      {/* Content area */}
      <div className="flex-1 overflow-hidden relative">
        {activeTab === "changes" && hasDiff ? (
          /* Diff view */
          <div
            className="absolute inset-0 overflow-y-auto p-6 text-sm font-mono leading-relaxed whitespace-pre-wrap"
            style={{ background: "var(--bg)", color: "var(--fg)" }}
          >
            {diffChanges.map((change, i) => {
              if (change.added) {
                return (
                  <span
                    key={i}
                    style={{
                      background: "#d4f7e8",
                      color: "#065f46",
                      display: "inline",
                    }}
                  >
                    {change.value}
                  </span>
                );
              }
              if (change.removed) {
                return (
                  <span
                    key={i}
                    style={{
                      background: "#ffe4e8",
                      color: "#9f1239",
                      textDecoration: "line-through",
                      display: "inline",
                    }}
                  >
                    {change.value}
                  </span>
                );
              }
              return (
                <span key={i} style={{ color: "var(--muted)" }}>
                  {change.value}
                </span>
              );
            })}
          </div>
        ) : streaming ? (
          /* Streaming: read-only pre */
          <pre
            ref={preRef}
            className="absolute inset-0 overflow-y-auto text-sm font-mono leading-relaxed whitespace-pre-wrap p-6 outline-none"
            style={{ color: "var(--fg)", background: "var(--surface)" }}
          >
            {streamingText || ""}
          </pre>
        ) : (
          /* Idle: editable textarea (or read-only) */
          <textarea
            ref={textareaRef}
            defaultValue={streamingText ?? initialContent}
            onChange={(e) => { onContentChange?.(e.target.value); setShowAiBanner(false); }}
            readOnly={readOnly}
            className="absolute inset-0 w-full h-full resize-none text-sm font-mono leading-relaxed p-6 outline-none border-0"
            style={{
              color: "var(--fg)",
              background: readOnly ? "var(--bg)" : "var(--surface)",
              lineHeight: 1.7,
              cursor: readOnly ? "default" : undefined,
            }}
            spellCheck={false}
            placeholder="Your tailored CV will appear here..."
          />
        )}
      </div>
    </div>
  );
}
