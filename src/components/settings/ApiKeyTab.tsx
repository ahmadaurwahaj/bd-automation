"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Eye, EyeOff, Loader2, Trash2, XCircle } from "lucide-react";

type AiProvider = "anthropic" | "gemini";

interface ProviderKeyInfo {
  hasKey: boolean;
  maskedKey: string | null;
  verifiedAt: string | null;
}

interface ApiKeyInfo {
  activeCvProvider: AiProvider;
  providers: Record<AiProvider, ProviderKeyInfo>;
}

const PROVIDERS: Array<{
  id: AiProvider;
  label: string;
  description: string;
  placeholder: string;
}> = [
  {
    id: "anthropic",
    label: "Anthropic",
    description: "Used for Claude CV crafting when selected.",
    placeholder: "sk-ant-api03-...",
  },
  {
    id: "gemini",
    label: "Gemini",
    description: "Used for Gemini CV crafting and Stagehand automation when selected.",
    placeholder: "Paste Gemini API key",
  },
];

function parseErrorMessage(message: unknown) {
  if (typeof message !== "string") return "Request failed";
  try {
    const parsed = JSON.parse(message);
    return parsed?.error?.message ?? parsed?.message ?? message;
  } catch {
    return message;
  }
}

function formatVerifiedAt(value: string | null) {
  if (!value) return null;
  return new Date(value).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

async function fetchApiKeyInfo() {
  const res = await fetch("/api/settings/api-key").catch(() => null);
  if (!res?.ok) return null;
  return await res.json() as ApiKeyInfo;
}

export function ApiKeyTab() {
  const [info, setInfo] = useState<ApiKeyInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingProvider, setEditingProvider] = useState<AiProvider | null>(null);
  const [newKey, setNewKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [savingProvider, setSavingProvider] = useState(false);
  const [testingProvider, setTestingProvider] = useState<AiProvider | null>(null);
  const [testResult, setTestResult] = useState<Record<AiProvider, { ok: boolean; message: string } | null>>({
    anthropic: null,
    gemini: null,
  });
  const [removingProvider, setRemovingProvider] = useState<AiProvider | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<AiProvider | null>(null);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    let cancelled = false;

    fetchApiKeyInfo()
      .then((nextInfo) => {
        if (!cancelled && nextInfo) setInfo(nextInfo);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function refreshInfo() {
    const nextInfo = await fetchApiKeyInfo();
    if (nextInfo) setInfo(nextInfo);
  }

  async function saveActiveProvider(provider: AiProvider) {
    setSavingProvider(true);
    setSaveError("");

    const res = await fetch("/api/settings/api-key", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ activeCvProvider: provider }),
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setInfo((prev) => prev ? { ...prev, activeCvProvider: provider } : prev);
    } else {
      setSaveError(data.error ?? "Failed to update CV provider");
    }

    setSavingProvider(false);
  }

  async function handleSaveKey(provider: AiProvider) {
    setSavingKey(true);
    setSaveError("");

    const res = await fetch("/api/settings/api-key", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, key: newKey.trim() }),
    });
    const data = await res.json().catch(() => ({}));

    if (res.ok) {
      setEditingProvider(null);
      setNewKey("");
      setShowKey(false);
      setTestResult((prev) => ({ ...prev, [provider]: null }));
      await refreshInfo();
    } else {
      setSaveError(data.error ?? "Failed to save key");
    }

    setSavingKey(false);
  }

  async function handleTest(provider: AiProvider) {
    setTestingProvider(provider);
    setTestResult((prev) => ({ ...prev, [provider]: null }));

    const res = await fetch(`/api/settings/api-key/test?provider=${provider}`, { method: "POST" });
    const data = await res.json().catch(() => ({}));

    if (res.ok && data.ok) {
      setTestResult((prev) => ({
        ...prev,
        [provider]: { ok: true, message: `Key is valid (tested with ${data.model})` },
      }));
      await refreshInfo();
    } else {
      setTestResult((prev) => ({
        ...prev,
        [provider]: { ok: false, message: parseErrorMessage(data.error) },
      }));
    }

    setTestingProvider(null);
  }

  async function handleRemove(provider: AiProvider) {
    setRemovingProvider(provider);
    await fetch(`/api/settings/api-key?provider=${provider}`, { method: "DELETE" });
    setConfirmRemove(null);
    setTestResult((prev) => ({ ...prev, [provider]: null }));
    await refreshInfo();
    setRemovingProvider(null);
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8">
        <Loader2 size={14} className="animate-spin" style={{ color: "var(--muted)" }} />
        <span className="text-sm font-mono" style={{ color: "var(--muted)" }}>Loading...</span>
      </div>
    );
  }

  const activeProvider = info?.activeCvProvider ?? "anthropic";

  return (
    <div className="space-y-5 max-w-2xl">
      <div className="border-2 p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-4" style={{ color: "var(--muted)" }}>
          CV Craft Provider
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {PROVIDERS.map((provider) => {
            const isActive = activeProvider === provider.id;
            const hasKey = Boolean(info?.providers[provider.id].hasKey);
            return (
              <button
                key={provider.id}
                type="button"
                onClick={() => saveActiveProvider(provider.id)}
                disabled={savingProvider || !hasKey}
                style={{
                  textAlign: "left",
                  padding: "14px 16px",
                  borderRadius: 8,
                  border: isActive ? "1px solid var(--accent)" : "1px solid var(--border)",
                  background: isActive ? "var(--accent-light)" : "var(--surface)",
                  color: isActive ? "var(--accent)" : "var(--fg)",
                  cursor: savingProvider || !hasKey ? "not-allowed" : "pointer",
                  opacity: hasKey ? 1 : 0.55,
                }}
              >
                <span className="block text-sm font-semibold">{provider.label}</span>
                <span className="block text-xs mt-1" style={{ color: "var(--muted)" }}>
                  {hasKey ? provider.description : "Add a key before selecting this provider."}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {PROVIDERS.map((provider) => {
        const providerInfo = info?.providers[provider.id] ?? { hasKey: false, maskedKey: null, verifiedAt: null };
        const result = testResult[provider.id];
        const isEditing = editingProvider === provider.id;
        const verifiedAt = formatVerifiedAt(providerInfo.verifiedAt);

        return (
          <div key={provider.id} className="border-2 p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <p className="text-xs font-mono uppercase tracking-widest mb-2" style={{ color: "var(--muted)" }}>
              {provider.label} API Key
            </p>
            <p className="text-sm mb-4" style={{ color: "var(--muted)" }}>
              {provider.description}
            </p>

            {providerInfo.hasKey ? (
              <div className="space-y-3">
                <code
                  className="block text-sm font-mono px-3 py-2 border-2"
                  style={{ background: "var(--bg-2)", borderColor: "var(--border)", color: "var(--fg)" }}
                >
                  {providerInfo.maskedKey}
                </code>
                {verifiedAt && (
                  <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
                    Last verified: {verifiedAt}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm mb-3" style={{ color: "var(--muted)" }}>
                No {provider.label} key configured.
              </p>
            )}

            {result && (
              <div
                className="flex items-center gap-2 px-3 py-2 border-l-2 text-xs font-mono mt-3"
                style={{
                  borderColor: result.ok ? "var(--positive)" : "var(--negative)",
                  color: result.ok ? "var(--positive)" : "var(--negative)",
                  background: result.ok ? "var(--positive-bg)" : "var(--negative-bg)",
                }}
              >
                {result.ok ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                {result.message}
              </div>
            )}

            <div className="flex items-center gap-2 flex-wrap pt-4">
              {providerInfo.hasKey && (
                <button
                  onClick={() => handleTest(provider.id)}
                  disabled={testingProvider === provider.id}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border-2 transition-colors disabled:opacity-50"
                  style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--accent)"; e.currentTarget.style.color = "var(--accent)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
                >
                  {testingProvider === provider.id ? <Loader2 size={11} className="animate-spin" /> : <CheckCircle2 size={11} />}
                  Test key
                </button>
              )}

              <button
                onClick={() => {
                  setEditingProvider(provider.id);
                  setSaveError("");
                  setNewKey("");
                }}
                className="px-3 py-1.5 text-xs font-mono border-2 transition-colors"
                style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--accent)"; e.currentTarget.style.color = "var(--accent)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
              >
                {providerInfo.hasKey ? "Replace key" : "Add key"}
              </button>

              {providerInfo.hasKey && (
                confirmRemove === provider.id ? (
                  <div className="flex items-center gap-2 ml-auto">
                    <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>Are you sure?</span>
                    <button
                      onClick={() => handleRemove(provider.id)}
                      disabled={removingProvider === provider.id}
                      className="px-3 py-1.5 text-xs font-mono border-2 transition-colors"
                      style={{ borderColor: "var(--negative)", color: "var(--negative)", background: "transparent" }}
                    >
                      {removingProvider === provider.id ? "Removing..." : "Yes, remove"}
                    </button>
                    <button
                      onClick={() => setConfirmRemove(null)}
                      className="px-3 py-1.5 text-xs font-mono border-2 transition-colors"
                      style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmRemove(provider.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border-2 transition-colors ml-auto"
                    style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--negative)"; e.currentTarget.style.color = "var(--negative)"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
                  >
                    <Trash2 size={11} /> Remove key
                  </button>
                )
              )}
            </div>

            {isEditing && (
              <div className="border-2 p-4 mt-4" style={{ background: "var(--bg-2)", borderColor: "var(--accent)" }}>
                <p className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: "var(--muted)" }}>
                  {providerInfo.hasKey ? `Replace ${provider.label} Key` : `Add ${provider.label} Key`}
                </p>
                <div className="relative mb-3">
                  <input
                    type={showKey ? "text" : "password"}
                    value={newKey}
                    onChange={(e) => setNewKey(e.target.value)}
                    placeholder={provider.placeholder}
                    className="w-full border-2 px-3 py-2.5 pr-10 text-sm font-mono outline-none transition-colors"
                    style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--fg)" }}
                    onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
                    onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
                    onKeyDown={(e) => e.key === "Enter" && newKey.trim() && handleSaveKey(provider.id)}
                    autoFocus
                  />
                  <button
                    onClick={() => setShowKey((value) => !value)}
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
                    onClick={() => handleSaveKey(provider.id)}
                    disabled={!newKey.trim() || savingKey}
                    className="px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-40"
                    style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
                    onMouseEnter={(e) => { if (newKey.trim()) e.currentTarget.style.background = "var(--accent-hover)"; }}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "var(--accent)")}
                  >
                    {savingKey ? "Saving..." : "Save Key"}
                  </button>
                  <button
                    onClick={() => {
                      setEditingProvider(null);
                      setNewKey("");
                      setSaveError("");
                      setShowKey(false);
                    }}
                    className="px-4 py-2 text-sm font-mono border-2 transition-colors"
                    style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
        Keys are encrypted at rest with AES-256-GCM. Full keys are never shown after saving.
      </p>
    </div>
  );
}
