"use client";

import { useState, useEffect, useCallback } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";

interface PortalCreds {
  stepstoneEmail: string;
  stepstonePassword: string;
  xingEmail: string;
  xingPassword: string;
}

export function PortalsTab() {
  const [data, setData] = useState<PortalCreds>({
    stepstoneEmail: "", stepstonePassword: "",
    xingEmail: "", xingPassword: "",
  });
  const [showStepstone, setShowStepstone] = useState(false);
  const [showXing, setShowXing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/settings/profile").catch(() => null);
    if (res?.ok) {
      const d = await res.json();
      const p = d.profile ?? {};
      setData({
        stepstoneEmail: p.stepstoneEmail ?? "",
        stepstonePassword: "",
        xingEmail: p.xingEmail ?? "",
        xingPassword: "",
      });
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSave = async () => {
    setSaving(true);
    setError("");

    const payload: Record<string, string> = {};
    if (data.stepstoneEmail !== undefined) payload.stepstoneEmail = data.stepstoneEmail;
    if (data.xingEmail !== undefined) payload.xingEmail = data.xingEmail;

    const res = await fetch("/api/settings/portals/credentials", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        stepstoneEmail: data.stepstoneEmail || null,
        stepstonePassword: data.stepstonePassword || undefined,
        xingEmail: data.xingEmail || null,
        xingPassword: data.xingPassword || undefined,
      }),
    });

    if (res.ok) {
      setSaved(true);
      setData((prev) => ({ ...prev, stepstonePassword: "", xingPassword: "" }));
      setTimeout(() => setSaved(false), 2500);
    } else {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? "Failed to save");
    }
    setSaving(false);
  };

  const inputClass = "w-full border-2 px-3 py-2.5 text-sm outline-none font-mono transition-colors";
  const inputStyle = { background: "var(--bg)", borderColor: "var(--border)", color: "var(--fg)" };
  const focusIn = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = "var(--accent)");
  const focusOut = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = "var(--border)");

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8">
        <Loader2 size={14} className="animate-spin" style={{ color: "var(--muted)" }} />
        <span className="text-sm font-mono" style={{ color: "var(--muted)" }}>Loading...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
        Portal credentials are encrypted with AES-256-GCM and stored in the database. Passwords are write-only — enter a new one only if you want to update it.
      </p>

      {/* StepStone */}
      <div className="border-2 p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-4" style={{ color: "var(--muted)" }}>
          StepStone
        </p>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
              Email
            </label>
            <input
              type="email"
              className={inputClass}
              style={inputStyle}
              value={data.stepstoneEmail}
              onChange={(e) => setData((d) => ({ ...d, stepstoneEmail: e.target.value }))}
              onFocus={focusIn}
              onBlur={focusOut}
              placeholder="your@email.com"
            />
          </div>
          <div>
            <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
              Password <span className="normal-case tracking-normal font-sans" style={{ color: "var(--muted)" }}>(leave blank to keep existing)</span>
            </label>
            <div className="relative">
              <input
                type={showStepstone ? "text" : "password"}
                className={inputClass + " pr-10"}
                style={inputStyle}
                value={data.stepstonePassword}
                onChange={(e) => setData((d) => ({ ...d, stepstonePassword: e.target.value }))}
                onFocus={focusIn}
                onBlur={focusOut}
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowStepstone((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2"
                style={{ color: "var(--muted)" }}
              >
                {showStepstone ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Xing */}
      <div className="border-2 p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-4" style={{ color: "var(--muted)" }}>
          Xing
        </p>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
              Email
            </label>
            <input
              type="email"
              className={inputClass}
              style={inputStyle}
              value={data.xingEmail}
              onChange={(e) => setData((d) => ({ ...d, xingEmail: e.target.value }))}
              onFocus={focusIn}
              onBlur={focusOut}
              placeholder="your@email.com"
            />
          </div>
          <div>
            <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
              Password <span className="normal-case tracking-normal font-sans" style={{ color: "var(--muted)" }}>(leave blank to keep existing)</span>
            </label>
            <div className="relative">
              <input
                type={showXing ? "text" : "password"}
                className={inputClass + " pr-10"}
                style={inputStyle}
                value={data.xingPassword}
                onChange={(e) => setData((d) => ({ ...d, xingPassword: e.target.value }))}
                onFocus={focusIn}
                onBlur={focusOut}
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowXing((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2"
                style={{ color: "var(--muted)" }}
              >
                {showXing ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <p className="text-xs font-mono border-l-2 pl-3 py-1"
          style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}>
          {error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-6 py-2.5 text-sm font-semibold tracking-wide transition-colors disabled:opacity-50"
          style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
          onMouseEnter={(e) => { if (!saving) e.currentTarget.style.background = "var(--accent-hover)"; }}
          onMouseLeave={(e) => (e.currentTarget.style.background = "var(--accent)")}
        >
          {saving ? "Saving..." : "Save Credentials"}
        </button>
        {saved && (
          <span className="text-xs font-mono" style={{ color: "var(--positive)" }}>✓ Saved</span>
        )}
      </div>
    </div>
  );
}
