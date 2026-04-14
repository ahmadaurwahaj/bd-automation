"use client";

import { useState, useEffect, useCallback } from "react";
import { Loader2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function CvEditorTab() {
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/settings/cv").catch(() => null);
    if (res?.ok) {
      const d = await res.json();
      setContent(d.content ?? "");
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSave = async () => {
    setSaving(true);
    setError("");
    const res = await fetch("/api/settings/cv", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    if (res.ok) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } else {
      setError("Failed to save CV");
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8">
        <Loader2 size={14} className="animate-spin" style={{ color: "var(--muted)" }} />
        <span className="text-sm font-mono" style={{ color: "var(--muted)" }}>Loading cv.md...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex border-2 overflow-hidden" style={{ borderColor: "var(--border)" }}>
          {["Edit", "Preview"].map((tab) => {
            const active = tab === "Preview" ? preview : !preview;
            return (
              <button
                key={tab}
                onClick={() => setPreview(tab === "Preview")}
                className="px-3 py-1.5 text-xs font-mono transition-colors"
                style={{
                  background: active ? "var(--accent)" : "var(--surface)",
                  color: active ? "var(--accent-fg)" : "var(--muted)",
                }}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {saved && <span className="text-xs font-mono" style={{ color: "var(--positive)" }}>✓ Saved</span>}
          {error && <span className="text-xs font-mono" style={{ color: "var(--negative)" }}>{error}</span>}
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-1.5 text-sm font-semibold transition-colors disabled:opacity-50"
            style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
            onMouseEnter={(e) => { if (!saving) e.currentTarget.style.background = "var(--accent-hover)"; }}
            onMouseLeave={(e) => (e.currentTarget.style.background = "var(--accent)")}
          >
            {saving ? "Saving..." : "Save CV"}
          </button>
        </div>
      </div>

      {/* Editor / Preview */}
      {!preview ? (
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full border-2 px-4 py-3 text-sm font-mono resize-none outline-none transition-colors"
          style={{
            background: "var(--bg)",
            borderColor: "var(--border)",
            color: "var(--fg)",
            minHeight: "60vh",
            lineHeight: 1.7,
          }}
          onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
          onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
          spellCheck={false}
        />
      ) : (
        <div
          className="border-2 px-6 py-5 overflow-y-auto"
          style={{ background: "var(--surface)", borderColor: "var(--border)", minHeight: "60vh" }}
        >
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              h1: ({ children }) => <h1 className="text-2xl font-semibold mb-4 pb-2 border-b-2" style={{ color: "var(--fg)", borderColor: "var(--border)" }}>{children}</h1>,
              h2: ({ children }) => <h2 className="text-lg font-semibold mt-6 mb-2" style={{ color: "var(--fg)" }}>{children}</h2>,
              h3: ({ children }) => <h3 className="text-sm font-semibold mt-4 mb-1.5 font-mono uppercase tracking-wider" style={{ color: "var(--accent)" }}>{children}</h3>,
              p: ({ children }) => <p className="text-sm leading-relaxed mb-3" style={{ color: "var(--fg)" }}>{children}</p>,
              ul: ({ children }) => <ul className="text-sm mb-3 pl-4 space-y-0.5" style={{ color: "var(--fg)" }}>{children}</ul>,
              li: ({ children }) => <li className="leading-relaxed" style={{ color: "var(--fg)" }}><span className="mr-1.5" style={{ color: "var(--muted)" }}>·</span>{children}</li>,
              strong: ({ children }) => <strong className="font-semibold" style={{ color: "var(--fg)" }}>{children}</strong>,
              hr: () => <hr className="border-t-2 my-5" style={{ borderColor: "var(--border)" }} />,
            }}
          >
            {content || "*Your CV will appear here...*"}
          </ReactMarkdown>
        </div>
      )}

      <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
        Editing <code className="px-1 border" style={{ background: "var(--bg-2)", borderColor: "var(--border)" }}>cv.md</code> — this is the canonical CV used in all evaluations and PDF generation.
      </p>
    </div>
  );
}
