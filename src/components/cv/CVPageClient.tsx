"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { CVEditor } from "@/components/cv/CVEditor";
import { PdfPreview } from "@/components/cv/PdfPreview";
import { KeywordSidebar } from "@/components/cv/KeywordSidebar";
import { ExportButton } from "@/components/cv/ExportButton";
import { ArrowLeft, Sparkles, Loader2, FileText } from "lucide-react";

interface CVPageClientProps {
  jobId: string;
  jobTitle: string;
  company: string;
  jobKeywords: string[];
  gaps: string[];
  existingCVId?: string;
  existingCVContent?: string;
  baseCVContent?: string;
  isApplied?: boolean;
}

export function CVPageClient({
  jobId,
  jobTitle,
  company,
  jobKeywords,
  gaps,
  existingCVId,
  existingCVContent,
  baseCVContent,
  isApplied = false,
}: CVPageClientProps) {
  const [crafting, setCrafting] = useState(false);
  const [streamText, setStreamText] = useState(existingCVContent ?? "");
  const [error, setError] = useState<string | null>(null);
  const [savedCvId, setSavedCvId] = useState<string | undefined>(existingCVId);
  const [exportedFileUrl, setExportedFileUrl] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const router = useRouter();

  async function handleCraft() {
    setCrafting(true);
    setError(null);
    setStreamText("");
    setExportedFileUrl(null);
    setShowPreview(false);
    abortRef.current = new AbortController();

    try {
      const res = await fetch("/api/cv/craft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId }),
        signal: abortRef.current.signal,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Craft failed");
      }

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.replace(/^data: /, "").trim();
          if (!trimmed) continue;
          let msg: Record<string, unknown>;
          try {
            msg = JSON.parse(trimmed);
          } catch {
            continue;
          }
          if (msg.type === "chunk") {
            accumulated += msg.text as string;
            // Clean markdown/json code fences on the fly
            let cleanText = accumulated.replace(/^```(?:json|markdown)?\s*/i, "");
            cleanText = cleanText.replace(/\s*```\s*$/i, "");
            setStreamText(cleanText);
          } else if (msg.type === "error") {
            throw new Error(msg.message as string);
          }
        }
      }
    } catch (e: unknown) {
      const err = e as Error;
      if (err.name !== "AbortError") setError(err.message);
    } finally {
      setCrafting(false);
    }
  }

  function handleStop() {
    abortRef.current?.abort();
    setCrafting(false);
  }

  function handleSaved(cvId: string) {
    setSavedCvId(cvId);
    router.refresh();
  }

  function handleExported(cvId: string, fileUrl: string) {
    setSavedCvId(cvId);
    setExportedFileUrl(fileUrl);
    setShowPreview(true);
    router.refresh();
  }

  return (
    <div className="flex flex-col h-screen" style={{ background: "var(--bg)" }}>
      {/* Top bar */}
      <div
        className="flex items-center gap-4 px-6 py-4 flex-shrink-0"
        style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)" }}
      >
        <button
          onClick={() => router.back()}
          className="flex items-center gap-1.5 transition-colors"
          style={{ color: "var(--muted)", fontSize: 13, fontWeight: 500, background: "transparent", border: "none" }}
        >
          <ArrowLeft size={14} /> Back
        </button>

        <div className="flex-1 min-w-0 ml-4">
          <p style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 2 }}>
            Tailoring CV for
          </p>
          <p className="truncate" style={{ fontSize: 14, fontWeight: 600, color: "var(--fg)" }}>
            {jobTitle} <span style={{ color: "var(--accent)" }}>@ {company}</span>
          </p>
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
          {error && (
            <p style={{ fontSize: 12, borderLeft: "2px solid var(--negative)", paddingLeft: 8, color: "var(--negative)" }}>
              {error}
            </p>
          )}

          {showPreview && (
            <button
              onClick={() => setShowPreview(false)}
              className="flex items-center gap-2 transition-colors"
              style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 600, color: "var(--fg)" }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "var(--surface-2)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
            >
              <FileText size={14} /> Back to Edit
            </button>
          )}

          {isApplied ? (
            <span style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 500, color: "var(--muted)" }}>
              Read-only · Applied
            </span>
          ) : (
            <button
              id="craft-cv-btn"
              onClick={crafting ? handleStop : handleCraft}
              className="flex items-center gap-2 transition-colors"
              style={{
                background: crafting ? "transparent" : "var(--accent)",
                color: crafting ? "var(--muted)" : "var(--accent-fg)",
                borderRadius: 8,
                border: crafting ? "1px solid var(--border)" : "none",
                padding: crafting ? "9px 16px" : "9px 20px",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
                boxShadow: crafting ? "none" : "0 2px 8px rgba(27,74,92,0.25)",
              }}
              onMouseEnter={(e) => {
                if (crafting) {
                  e.currentTarget.style.borderColor = "var(--negative)";
                  e.currentTarget.style.color = "var(--negative)";
                } else {
                  e.currentTarget.style.background = "var(--accent-hover)";
                }
              }}
              onMouseLeave={(e) => {
                if (crafting) {
                  e.currentTarget.style.borderColor = "var(--border)";
                  e.currentTarget.style.color = "var(--muted)";
                } else {
                  e.currentTarget.style.background = "var(--accent)";
                }
              }}
            >
              {crafting ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Sparkles size={14} />
              )}
              <span>{crafting ? "Stop" : streamText ? "Re-craft" : "Craft CV"}</span>
            </button>
          )}

          {!isApplied && (
            <ExportButton
              cvId={savedCvId}
              content={streamText}
              jobId={jobId}
              disabled={!streamText || crafting}
              onSaved={handleSaved}
              onExported={handleExported}
            />
          )}
        </div>
      </div>

      {/* Main 2-col editor */}
      <div className="flex flex-1 overflow-hidden">
        {/* Editor or PDF Preview */}
        <div className="flex-1 overflow-hidden">
          {showPreview && exportedFileUrl ? (
            <PdfPreview url={exportedFileUrl} height="100%" className="h-full" />
          ) : (
            <CVEditor
              initialContent={existingCVContent}
              streaming={crafting}
              streamingText={streamText}
              onContentChange={setStreamText}
              baseCVContent={baseCVContent}
              readOnly={isApplied}
              jobId={jobId}
            />
          )}
        </div>

        {/* Keyword sidebar */}
        <div className="w-64 flex-shrink-0 hidden lg:flex flex-col">
          <KeywordSidebar
            jobKeywords={jobKeywords}
            cvContent={streamText}
            gaps={gaps}
          />
        </div>
      </div>
    </div>
  );
}
