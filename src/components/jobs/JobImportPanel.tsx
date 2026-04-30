"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Plus, X, Upload, CheckCircle2, AlertCircle, AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";

const EXAMPLE = JSON.stringify(
  [
    {
      title: "Senior React Developer",
      company: "Acme Corp",
      applicationUrl: "https://acme.com/jobs/senior-react",
      description: "We are looking for an experienced React developer...",
      location: "Berlin",
      remotePolicy: "hybrid",
      salaryMin: 80000,
      salaryMax: 100000,
      matchScore: 87,
      matchReasons: ["5+ years React", "TypeScript proficiency"],
      gaps: ["No Kubernetes experience"],
      postedAt: "2024-03-15",
    },
  ],
  null,
  2
);

interface ImportResult {
  added: number;
  skipped: number;
  errors: string[];
}

export function JobImportPanel() {
  const [open, setOpen] = useState(false);
  const [raw, setRaw] = useState("");
  const [parseError, setParseError] = useState<string | null>(null);
  const [preview, setPreview] = useState<unknown[] | null>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [showExample, setShowExample] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const router = useRouter();

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") handleClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open]);

  // Lock body scroll while open
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  function handleRawChange(value: string) {
    setRaw(value);
    setParseError(null);
    setResult(null);

    if (!value.trim()) { setPreview(null); return; }

    try {
      let parsed = JSON.parse(value);
      if (!Array.isArray(parsed) && parsed && typeof parsed === "object" && Array.isArray(parsed.jobs)) {
        parsed = parsed.jobs;
      }
      if (!Array.isArray(parsed)) {
        setParseError("Expected a JSON array of job objects");
        setPreview(null);
        return;
      }
      setPreview(parsed);
    } catch (e) {
      setParseError(e instanceof Error ? e.message : "Invalid JSON");
      setPreview(null);
    }
  }

  function loadExample() {
    setRaw(EXAMPLE);
    handleRawChange(EXAMPLE);
    setShowExample(false);
  }

  async function handleImport() {
    if (!preview || preview.length === 0) return;
    setImporting(true);
    setResult(null);

    try {
      const res = await fetch("/api/jobs/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobs: preview }),
      });
      const data = await res.json() as ImportResult;
      setResult(data);
      if (data.added > 0) router.refresh();
    } catch {
      setResult({ added: 0, skipped: 0, errors: ["Network error — please try again."] });
    } finally {
      setImporting(false);
    }
  }

  function handleClose() {
    setOpen(false);
    setRaw("");
    setPreview(null);
    setParseError(null);
    setResult(null);
    setShowExample(false);
  }

  return (
    <>
      {/* Trigger */}
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 px-4 py-2 text-sm font-semibold transition-colors"
        style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
        onMouseEnter={(e) => { e.currentTarget.style.background = "var(--accent-hover)"; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = "var(--accent)"; }}
      >
        <Plus size={14} /> Add Jobs
      </button>

      {/* Modal */}
      {open && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-50"
            style={{ background: "rgba(5,42,30,0.45)" }}
            onClick={handleClose}
          />

          {/* Dialog */}
          <div
            className="fixed z-50 border-2 flex flex-col"
            style={{
              background: "var(--surface)",
              borderColor: "var(--border-strong)",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: "min(640px, calc(100vw - 32px))",
              maxHeight: "calc(100vh - 64px)",
            }}
          >
            {/* Header */}
            <div
              className="flex items-start justify-between px-6 py-5 border-b-2 flex-shrink-0"
              style={{ borderColor: "var(--border)" }}
            >
              <div>
                <p className="text-xs font-mono uppercase tracking-widest mb-0.5" style={{ color: "var(--muted)" }}>
                  Manual import
                </p>
                <p className="text-lg font-semibold tracking-tight" style={{ color: "var(--fg)" }}>
                  Paste job list as JSON
                </p>
              </div>
              <button
                onClick={handleClose}
                className="mt-0.5 p-1 transition-colors"
                style={{ color: "var(--muted)" }}
                onMouseEnter={(e) => { e.currentTarget.style.color = "var(--fg)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted)"; }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">

              {/* Required fields note */}
              <div
                className="border-2 p-3 text-xs font-mono"
                style={{ borderColor: "var(--border)", background: "var(--bg)", color: "var(--muted)" }}
              >
                <span className="font-semibold" style={{ color: "var(--fg)" }}>Required:</span>{" "}
                <code style={{ color: "var(--accent)" }}>title</code>,{" "}
                <code style={{ color: "var(--accent)" }}>company</code>,{" "}
                <code style={{ color: "var(--accent)" }}>applicationUrl</code>
                {"  ·  "}
                <span className="font-semibold" style={{ color: "var(--fg)" }}>Optional:</span>{" "}
                description, location, remotePolicy, salaryMin/Max, companyType, source, postedAt, matchScore, matchReasons, gaps
              </div>

              {/* Example toggle */}
              <div>
                <button
                  onClick={() => setShowExample((v) => !v)}
                  className="flex items-center gap-1.5 text-xs font-mono transition-colors"
                  style={{ color: "var(--muted)" }}
                  onMouseEnter={(e) => { e.currentTarget.style.color = "var(--accent)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted)"; }}
                >
                  {showExample ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                  {showExample ? "Hide example" : "Show example JSON"}
                </button>

                {showExample && (
                  <div className="mt-2 relative">
                    <pre
                      className="text-xs font-mono p-4 border-2 overflow-x-auto"
                      style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--muted)", maxHeight: 200 }}
                    >
                      {EXAMPLE}
                    </pre>
                    <button
                      onClick={loadExample}
                      className="absolute top-2 right-2 px-3 py-1 text-xs font-mono border-2 transition-colors"
                      style={{ borderColor: "var(--border)", color: "var(--fg)", background: "var(--surface)" }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = "var(--surface-2)"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = "var(--surface)"; }}
                    >
                      Use this
                    </button>
                  </div>
                )}
              </div>

              {/* JSON textarea */}
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
                  JSON
                </label>
                <textarea
                  ref={textareaRef}
                  value={raw}
                  onChange={(e) => handleRawChange(e.target.value)}
                  rows={10}
                  placeholder={`[\n  {\n    "title": "Software Engineer",\n    "company": "Acme Corp",\n    "applicationUrl": "https://..."\n  }\n]`}
                  className="w-full resize-y text-xs font-mono p-3 outline-none border-2 transition-colors"
                  style={{
                    background: "var(--bg)",
                    borderColor: parseError ? "var(--negative)" : "var(--border)",
                    color: "var(--fg)",
                    lineHeight: 1.6,
                    minHeight: 180,
                  }}
                  onFocus={(e) => { if (!parseError) e.target.style.borderColor = "var(--accent)"; }}
                  onBlur={(e) => { if (!parseError) e.target.style.borderColor = "var(--border)"; }}
                  spellCheck={false}
                />
                {parseError && (
                  <p
                    className="mt-1 text-xs font-mono border-l-2 pl-3 py-1"
                    style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}
                  >
                    {parseError}
                  </p>
                )}
              </div>

              {/* Preview count */}
              {preview && !parseError && (
                <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
                  <span className="font-semibold" style={{ color: "var(--fg)" }}>{preview.length}</span>{" "}
                  job{preview.length !== 1 ? "s" : ""} parsed — ready to import
                </p>
              )}

              {/* Result */}
              {result && (
                <div className="space-y-2">
                  {result.added > 0 && (
                    <div
                      className="flex items-center gap-2 p-3 border-2 border-l-4"
                      style={{ borderColor: "var(--border)", borderLeftColor: "var(--positive)", background: "var(--surface)" }}
                    >
                      <CheckCircle2 size={14} style={{ color: "var(--positive)" }} />
                      <p className="text-xs font-mono" style={{ color: "var(--fg)" }}>
                        <span className="font-semibold">{result.added}</span> job{result.added !== 1 ? "s" : ""} added
                        {result.skipped > 0 && `, ${result.skipped} skipped (duplicate URL)`}
                      </p>
                    </div>
                  )}
                  {result.added === 0 && result.skipped > 0 && (
                    <div
                      className="flex items-center gap-2 p-3 border-2 border-l-4"
                      style={{ borderColor: "var(--border)", borderLeftColor: "var(--accent)", background: "var(--surface)" }}
                    >
                      <AlertTriangle size={14} style={{ color: "var(--accent)" }} />
                      <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
                        {result.skipped} job{result.skipped !== 1 ? "s" : ""} skipped — already in your list (duplicate URL)
                      </p>
                    </div>
                  )}
                  {result.errors.map((err, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 p-3 border-2 border-l-4"
                      style={{ borderColor: "var(--border)", borderLeftColor: "var(--negative)", background: "var(--negative-bg)" }}
                    >
                      <AlertCircle size={14} className="flex-shrink-0 mt-0.5" style={{ color: "var(--negative)" }} />
                      <p className="text-xs font-mono" style={{ color: "var(--negative)" }}>{err}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer actions */}
            <div
              className="flex items-center gap-3 px-6 py-4 border-t-2 flex-shrink-0"
              style={{ borderColor: "var(--border)", background: "var(--bg-2)" }}
            >
              <button
                onClick={handleImport}
                disabled={importing || !preview || preview.length === 0 || !!parseError}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold tracking-wide transition-colors disabled:opacity-40"
                style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
                onMouseEnter={(e) => { if (!importing) e.currentTarget.style.background = "var(--accent-hover)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "var(--accent)"; }}
              >
                <Upload size={13} />
                {importing ? "Adding..." : `Add ${preview?.length ?? 0} job${(preview?.length ?? 0) !== 1 ? "s" : ""} →`}
              </button>
              <button
                onClick={handleClose}
                className="px-5 py-2.5 text-sm font-mono border-2 transition-colors"
                style={{ borderColor: "var(--border)", color: "var(--fg)", background: "transparent" }}
                onMouseEnter={(e) => { e.currentTarget.style.background = "var(--surface-2)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              >
                Cancel
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
