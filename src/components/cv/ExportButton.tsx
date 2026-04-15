"use client";

import { useState } from "react";
import { Download, Save, Loader2, Info } from "lucide-react";

interface ExportButtonProps {
  cvId?: string;
  content: string;
  jobId: string;
  disabled?: boolean;
  onSaved?: (cvId: string) => void;
  onExported?: (cvId: string, fileUrl: string) => void;
}

export function ExportButton({
  cvId,
  content,
  jobId,
  disabled,
  onSaved,
  onExported,
}: ExportButtonProps) {
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedCvId, setSavedCvId] = useState<string | undefined>(cvId);
  const [injectInfo, setInjectInfo] = useState<string | null>(null);

  async function handleSave() {
    if (!content.trim()) return;
    setSaving(true);
    setError(null);
    setInjectInfo(null);

    try {
      const res = await fetch("/api/cv/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cvId: savedCvId, content, jobId, saveOnly: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Save failed");

      const newId = data.cv?.id ?? savedCvId;
      setSavedCvId(newId);
      onSaved?.(newId);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleExport() {
    if (!content.trim()) return;
    setExporting(true);
    setError(null);
    setInjectInfo(null);

    try {
      const res = await fetch("/api/cv/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cvId: savedCvId, content, jobId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Export failed");

      const newId = data.cv?.id ?? savedCvId;
      setSavedCvId(newId);

      // Show injection coverage info
      if (data.totalChanges > 0) {
        const pct = Math.round((data.appliedCount / data.totalChanges) * 100);
        setInjectInfo(
          data.appliedCount === data.totalChanges
            ? `All ${data.totalChanges} text change(s) injected into PDF.`
            : `${data.appliedCount} of ${data.totalChanges} text change(s) injected (${pct}%). Remaining lines preserved as original.`
        );
      }

      // Trigger browser download
      const dl = await fetch(data.fileUrl);
      const blob = await dl.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "tailored_cv.pdf";
      a.click();
      URL.revokeObjectURL(url);

      onExported?.(newId, data.fileUrl);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Export failed");
    } finally {
      setExporting(false);
    }
  }

  const busy = saving || exporting;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        {/* Save (text only) */}
        <button
          id="cv-save-btn"
          onClick={handleSave}
          disabled={disabled || busy}
          className="flex items-center gap-2 px-4 py-2.5 text-sm font-mono border-2 transition-colors disabled:opacity-50"
          style={{ borderColor: "var(--border)", color: "var(--fg)", background: "transparent" }}
          onMouseEnter={(e) => {
            if (!disabled && !busy) e.currentTarget.style.background = "var(--surface-2)";
          }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
        >
          {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
          {saving ? "Saving..." : "Save"}
        </button>

        {/* Export PDF */}
        <button
          id="cv-export-btn"
          onClick={handleExport}
          disabled={disabled || busy}
          className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold tracking-wide transition-colors disabled:opacity-50"
          style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
          onMouseEnter={(e) => {
            if (!disabled && !busy) e.currentTarget.style.background = "var(--accent-hover)";
          }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "var(--accent)"; }}
        >
          {exporting ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
          {exporting ? "Generating..." : "Export PDF →"}
        </button>
      </div>

      {injectInfo && (
        <p className="flex items-center gap-1.5 text-xs font-mono pl-1" style={{ color: "var(--muted)" }}>
          <Info size={11} /> {injectInfo}
        </p>
      )}

      {error && (
        <p className="text-xs font-mono border-l-2 pl-3 py-1"
          style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}>
          {error}
        </p>
      )}
    </div>
  );
}
