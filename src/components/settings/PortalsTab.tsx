"use client";

import { useState, useEffect, useCallback } from "react";
import { Loader2 } from "lucide-react";

export function PortalsTab() {
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/settings/portals").catch(() => null);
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
    const res = await fetch("/api/settings/portals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    if (res.ok) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } else {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? "Failed to save");
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8">
        <Loader2 size={14} className="animate-spin" style={{ color: "var(--muted)" }} />
        <span className="text-sm font-mono" style={{ color: "var(--muted)" }}>Loading portals.yml...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest" style={{ color: "var(--muted)" }}>
            portals.yml
          </p>
          <p className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
            Configure which companies to scan and what job titles to match.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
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
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>

      {content === "" && (
        <div
          className="border-2 border-l-4 px-4 py-3 text-sm"
          style={{ borderColor: "var(--border)", borderLeftColor: "#e6a817", background: "rgba(230,168,23,0.06)", color: "var(--muted)" }}
        >
          No <code className="font-mono text-xs px-1 border" style={{ background: "var(--bg-2)", borderColor: "var(--border)" }}>portals.yml</code> found.
          {" "}Paste your configuration below — it will be created on save.
        </div>
      )}

      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        spellCheck={false}
        className="w-full border-2 px-4 py-3 text-sm font-mono resize-none outline-none transition-colors"
        style={{
          background: "var(--bg)",
          borderColor: "var(--border)",
          color: "var(--fg)",
          minHeight: "60vh",
          lineHeight: 1.7,
          tabSize: 2,
        }}
        onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
        onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
        onKeyDown={(e) => {
          // Tab → insert 2 spaces
          if (e.key === "Tab") {
            e.preventDefault();
            const { selectionStart: s, selectionEnd: end, value: v } = e.currentTarget;
            e.currentTarget.value = v.slice(0, s) + "  " + v.slice(end);
            e.currentTarget.selectionStart = e.currentTarget.selectionEnd = s + 2;
            setContent(e.currentTarget.value);
          }
        }}
      />
    </div>
  );
}
