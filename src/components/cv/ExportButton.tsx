"use client";

import { useState } from "react";
import { Download, Save, Loader2 } from "lucide-react";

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

  async function handleSave() {
    if (!content.trim()) return;
    setSaving(true);
    setError(null);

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
          className="flex items-center gap-2 transition-colors disabled:opacity-50"
          style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 600, color: "var(--fg)", background: "transparent" }}
          onMouseEnter={(e) => {
            if (!disabled && !busy) e.currentTarget.style.background = "var(--surface-2)";
          }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          {saving ? "Saving..." : "Save"}
        </button>

        {/* Export PDF */}
        <button
          id="cv-export-btn"
          onClick={handleExport}
          disabled={disabled || busy}
          className="flex items-center gap-2 transition-colors disabled:opacity-50"
          style={{ background: "var(--accent)", color: "var(--accent-fg)", borderRadius: 8, border: "none", padding: "9px 20px", fontSize: 13, fontWeight: 600, boxShadow: "0 2px 8px rgba(27,74,92,0.25)", cursor: disabled || busy ? "not-allowed" : "pointer" }}
          onMouseEnter={(e) => {
            if (!disabled && !busy) e.currentTarget.style.background = "var(--accent-hover)";
          }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "var(--accent)"; }}
        >
          {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
          {exporting ? "Generating..." : "Export PDF →"}
        </button>
      </div>

      {error && (
        <p style={{ fontSize: 12, fontWeight: 500, color: "var(--negative)", borderLeft: "2px solid var(--negative)", paddingLeft: 8, paddingBottom: 2, paddingTop: 2, background: "var(--negative-bg)", marginTop: 4 }}>
          {error}
        </p>
      )}
    </div>
  );
}
