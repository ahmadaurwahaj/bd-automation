"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, ChevronDown, ChevronUp, CheckCircle, XCircle } from "lucide-react";
import { StepProps } from "../types";

const STEPS = [
  "Go to console.anthropic.com",
  'Sign up or log in (separate from claude.ai)',
  'Click "API Keys" in the left sidebar',
  'Click "Create Key" → copy it (you won\'t see it again)',
  'Add a payment method under "Billing" (pay-per-use, no subscription)',
];

const COSTS = [
  { action: "Evaluate 1 offer", cost: "~$0.07" },
  { action: "Generate PDF CV", cost: "~$0.02" },
  { action: "Scan portals", cost: "Free" },
  { action: "Batch 10 offers", cost: "~$0.70" },
  { action: "Interview prep", cost: "~$0.10" },
];

export function Step6ApiKey({ data, update, onNext, onBack }: StepProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [showKey, setShowKey] = useState(false);
  const [showInstructions, setShowInstructions] = useState(true);
  const [showCosts, setShowCosts] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState("");

  useEffect(() => { inputRef.current?.focus(); }, []);

  async function handleVerify() {
    setVerifyError("");
    setVerifying(true);
    try {
      const res = await fetch("/api/onboarding/verify-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: data.apiKey }),
      });
      if (res.ok) {
        update({ apiKeyVerified: true });
      } else {
        const body = await res.json().catch(() => ({}));
        setVerifyError(body.message ?? "Verification failed. Try again.");
        update({ apiKeyVerified: false });
      }
    } catch {
      setVerifyError("Network error — check your connection.");
    }
    setVerifying(false);
  }

  const inputClass = "w-full border-2 px-3 py-2.5 text-sm outline-none font-mono transition-colors";
  const inputStyle = { background: "var(--surface)", borderColor: "var(--border)", color: "var(--fg)" };

  return (
    <div className="max-w-lg w-full mx-auto">
      <div className="mb-8 pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
          Step 6 of 8
        </p>
        <h2 className="text-3xl font-semibold tracking-tight">Connect your AI engine</h2>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          career-ops runs Claude AI on your behalf. You bring your own key — we never see your usage or get charged for it.
        </p>
      </div>

      {/* Important distinction callout */}
      <div className="border-2 border-l-4 p-4 mb-5" style={{ borderColor: "var(--border)", borderLeftColor: "#f59e0b", background: "#fffbeb" }}>
        <p className="text-xs font-mono font-semibold mb-1" style={{ color: "#92400e" }}>
          ⚠  This is NOT your Claude.ai password or subscription.
        </p>
        <p className="text-xs font-mono" style={{ color: "#92400e" }}>
          You need an API key from console.anthropic.com — a separate developer account. Even if you have Claude Max, you need this.
        </p>
      </div>

      {/* How to get key */}
      <div className="border-2 mb-5" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
        <button
          className="w-full flex items-center justify-between px-4 py-3 text-xs font-mono uppercase tracking-wider"
          style={{ color: "var(--muted)" }}
          onClick={() => setShowInstructions((v) => !v)}
        >
          How to get your API key
          {showInstructions ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
        {showInstructions && (
          <div className="border-t-2 px-4 py-3" style={{ borderColor: "var(--border)" }}>
            <ol className="space-y-2">
              {STEPS.map((s, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className="font-mono font-semibold shrink-0" style={{ color: "var(--accent)" }}>{i + 1}.</span>
                  <span style={{ color: "var(--fg)" }}>
                    {s}
                    {i === 0 && (
                      <a
                        href="https://console.anthropic.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-2 text-xs font-mono underline"
                        style={{ color: "var(--accent)" }}
                      >
                        Open ↗
                      </a>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      {/* Cost transparency */}
      <div className="border-2 mb-5" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
        <button
          className="w-full flex items-center justify-between px-4 py-3 text-xs font-mono uppercase tracking-wider"
          style={{ color: "var(--muted)" }}
          onClick={() => setShowCosts((v) => !v)}
        >
          See estimated costs ▾
          {showCosts ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
        {showCosts && (
          <div className="border-t-2 px-4 py-3" style={{ borderColor: "var(--border)" }}>
            <div className="space-y-1">
              {COSTS.map(({ action, cost }) => (
                <div key={action} className="flex justify-between text-xs font-mono">
                  <span style={{ color: "var(--fg)" }}>• {action}</span>
                  <span style={{ color: "var(--muted)" }}>{cost}</span>
                </div>
              ))}
            </div>
            <p className="text-xs font-mono mt-3 pt-3 border-t-2" style={{ borderColor: "var(--border)", color: "var(--muted)" }}>
              Tip: set a monthly spend limit in console.anthropic.com to avoid surprises.
            </p>
          </div>
        )}
      </div>

      {/* Key input */}
      <div className="mb-4">
        <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
          Anthropic API Key
        </label>
        <div className="relative">
          <input
            ref={inputRef}
            type={showKey ? "text" : "password"}
            className={inputClass + " pr-10"}
            style={inputStyle}
            value={data.apiKey}
            onChange={(e) => { update({ apiKey: e.target.value, apiKeyVerified: false }); setVerifyError(""); }}
            onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
            onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
            placeholder="sk-ant-api03-••••••••••"
          />
          <button
            type="button"
            onClick={() => setShowKey((v) => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2"
            style={{ color: "var(--muted)" }}
          >
            {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        <p className="mt-1 text-xs font-mono" style={{ color: "var(--muted)" }}>
          Starts with sk-ant-api03-…
        </p>
      </div>

      {verifyError && (
        <p className="text-xs font-mono border-l-2 pl-3 py-1 mb-4" style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}>
          {verifyError}
        </p>
      )}

      {/* Verify button */}
      {!data.apiKeyVerified ? (
        <button
          onClick={handleVerify}
          disabled={!data.apiKey || verifying}
          className="w-full py-2.5 text-sm font-semibold tracking-wide transition-colors disabled:opacity-40 mb-3"
          style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
          onMouseEnter={(e) => !verifying && (e.currentTarget.style.background = "var(--accent-hover)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "var(--accent)")}
        >
          {verifying ? "Verifying…" : "Verify & save →"}
        </button>
      ) : (
        <div className="flex items-center gap-2 py-2.5 mb-3 border-2 px-4" style={{ borderColor: "var(--positive)", background: "var(--surface-2)" }}>
          <CheckCircle size={16} style={{ color: "var(--positive)" }} />
          <span className="text-sm font-mono" style={{ color: "var(--fg)" }}>Key verified!</span>
        </div>
      )}

      {/* Security note */}
      <div className="border-2 p-3 mb-6" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
        <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
          🔒 Your key is AES-256 encrypted at rest. It&apos;s never logged, never shared, and only leaves our server as an env variable in the Claude subprocess you trigger.
        </p>
      </div>

      <div className="flex gap-3">
        <button
          onClick={onBack}
          className="px-5 py-2.5 text-sm font-mono border-2 transition-colors"
          style={{ borderColor: "var(--border)", color: "var(--fg)", background: "transparent" }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "var(--surface-2)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
        >
          ← Back
        </button>
        <button
          onClick={onNext}
          className="flex-1 py-2.5 text-sm font-semibold tracking-wide transition-colors"
          style={{ background: data.apiKeyVerified ? "var(--accent)" : "var(--border-strong)", color: "var(--accent-fg)" }}
          onMouseEnter={(e) => data.apiKeyVerified && (e.currentTarget.style.background = "var(--accent-hover)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = data.apiKeyVerified ? "var(--accent)" : "var(--border-strong)")}
        >
          {data.apiKeyVerified ? "Continue →" : "Skip for now →"}
        </button>
      </div>
    </div>
  );
}
