"use client";

import { useState, useEffect, useCallback } from "react";
import { Eye, EyeOff, Loader2, CheckCircle2, XCircle, Trash2 } from "lucide-react";

interface ApiKeyInfo {
  hasKey: boolean;
  maskedKey: string | null;
  verifiedAt: string | null;
}

export function ApiKeyTab() {
  const [info, setInfo] = useState<ApiKeyInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [replacing, setReplacing] = useState(false);
  const [newKey, setNewKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [removing, setRemoving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [saveError, setSaveError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/settings/api-key").catch(() => null);
    if (res?.ok) setInfo(await res.json());
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSave = async () => {
    setSaving(true);
    setSaveError("");
    const res = await fetch("/api/settings/api-key", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: newKey.trim() }),
    });
    const data = await res.json();
    if (res.ok) {
      setInfo({ hasKey: true, maskedKey: data.maskedKey ?? null, verifiedAt: null });
      setReplacing(false);
      setNewKey("");
      setTestResult(null);
    } else {
      setSaveError(data.error ?? "Failed to save key");
    }
    setSaving(false);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await fetch("/api/settings/api-key/test", { method: "POST" });
    const data = await res.json();
    if (res.ok && data.ok) {
      setTestResult({ ok: true, message: `Key is valid (tested with ${data.model})` });
      setInfo((prev) => prev ? { ...prev, verifiedAt: new Date().toISOString() } : prev);
    } else {
      // Parse JSON error bodies into a readable message
      let msg = data.error ?? "Test failed";
      try {
        const parsed = typeof msg === "string" ? JSON.parse(msg) : msg;
        msg = parsed?.error?.message ?? parsed?.message ?? msg;
      } catch { /* not JSON, use as-is */ }
      setTestResult({ ok: false, message: msg });
    }
    setTesting(false);
  };

  const handleRemove = async () => {
    setRemoving(true);
    await fetch("/api/settings/api-key", { method: "DELETE" });
    setInfo({ hasKey: false, maskedKey: null, verifiedAt: null });
    setConfirmRemove(false);
    setTestResult(null);
    setRemoving(false);
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8">
        <Loader2 size={14} className="animate-spin" style={{ color: "var(--muted)" }} />
        <span className="text-sm font-mono" style={{ color: "var(--muted)" }}>Loading...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-2xl">
      {/* Current key status */}
      <div className="border-2 p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-4" style={{ color: "var(--muted)" }}>
          Anthropic API Key
        </p>

        {info?.hasKey ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <code
                className="flex-1 text-sm font-mono px-3 py-2 border-2"
                style={{ background: "var(--bg-2)", borderColor: "var(--border)", color: "var(--fg)" }}
              >
                {info.maskedKey}
              </code>
            </div>

            {info.verifiedAt && (
              <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
                Last verified: {new Date(info.verifiedAt).toLocaleDateString("en-US", {
                  year: "numeric", month: "short", day: "numeric",
                })}
              </p>
            )}

            {/* Test result */}
            {testResult && (
              <div
                className="flex items-center gap-2 px-3 py-2 border-l-2 text-xs font-mono"
                style={{
                  borderColor: testResult.ok ? "var(--positive)" : "var(--negative)",
                  color: testResult.ok ? "var(--positive)" : "var(--negative)",
                  background: testResult.ok ? "rgba(0,224,122,0.06)" : "var(--negative-bg)",
                }}
              >
                {testResult.ok ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                {testResult.message}
              </div>
            )}

            <div className="flex items-center gap-2 flex-wrap pt-1">
              <button
                onClick={handleTest}
                disabled={testing}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border-2 transition-colors disabled:opacity-50"
                style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--accent)"; e.currentTarget.style.color = "var(--accent)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
              >
                {testing ? <Loader2 size={11} className="animate-spin" /> : <CheckCircle2 size={11} />}
                Test key
              </button>

              <button
                onClick={() => { setReplacing(true); setSaveError(""); }}
                className="px-3 py-1.5 text-xs font-mono border-2 transition-colors"
                style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--accent)"; e.currentTarget.style.color = "var(--accent)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
              >
                Replace key
              </button>

              {!confirmRemove ? (
                <button
                  onClick={() => setConfirmRemove(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border-2 transition-colors ml-auto"
                  style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--negative)"; e.currentTarget.style.color = "var(--negative)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
                >
                  <Trash2 size={11} /> Remove key
                </button>
              ) : (
                <div className="flex items-center gap-2 ml-auto">
                  <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>Are you sure?</span>
                  <button
                    onClick={handleRemove}
                    disabled={removing}
                    className="px-3 py-1.5 text-xs font-mono border-2 transition-colors"
                    style={{ borderColor: "var(--negative)", color: "var(--negative)", background: "transparent" }}
                  >
                    {removing ? "Removing..." : "Yes, remove"}
                  </button>
                  <button
                    onClick={() => setConfirmRemove(false)}
                    className="px-3 py-1.5 text-xs font-mono border-2 transition-colors"
                    style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm" style={{ color: "var(--muted)" }}>
              No API key configured. Add your Anthropic API key to enable AI evaluations.
            </p>
            <button
              onClick={() => { setReplacing(true); setSaveError(""); }}
              className="px-4 py-2 text-sm font-semibold transition-colors"
              style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "var(--accent-hover)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "var(--accent)")}
            >
              Add API Key →
            </button>
          </div>
        )}
      </div>

      {/* Replace / Add key form */}
      {replacing && (
        <div className="border-2 p-5" style={{ background: "var(--surface)", borderColor: "var(--accent)" }}>
          <p className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: "var(--muted)" }}>
            {info?.hasKey ? "Replace API Key" : "Add API Key"}
          </p>
          <div className="relative mb-3">
            <input
              type={showKey ? "text" : "password"}
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              placeholder="sk-ant-api03-..."
              className="w-full border-2 px-3 py-2.5 pr-10 text-sm font-mono outline-none transition-colors"
              style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--fg)" }}
              onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
              onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
              onKeyDown={(e) => e.key === "Enter" && newKey.trim() && handleSave()}
              autoFocus
            />
            <button
              onClick={() => setShowKey((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2"
              style={{ color: "var(--muted)" }}
            >
              {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>

          {saveError && (
            <p className="text-xs font-mono border-l-2 pl-3 py-1 mb-3"
              style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}>
              {saveError}
            </p>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={handleSave}
              disabled={!newKey.trim() || saving}
              className="px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-40"
              style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
              onMouseEnter={(e) => { if (newKey.trim()) e.currentTarget.style.background = "var(--accent-hover)"; }}
              onMouseLeave={(e) => (e.currentTarget.style.background = "var(--accent)")}
            >
              {saving ? "Saving..." : "Save Key"}
            </button>
            <button
              onClick={() => { setReplacing(false); setNewKey(""); setSaveError(""); }}
              className="px-4 py-2 text-sm font-mono border-2 transition-colors"
              style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Security note */}
      <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
        Your key is encrypted at rest with AES-256-GCM. It is never logged or transmitted outside your machine.
      </p>
    </div>
  );
}
