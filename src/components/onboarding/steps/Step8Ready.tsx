"use client";

import { useState } from "react";
import { Check, FileText, Key, Building2, Target, Banknote, User } from "lucide-react";
import { OnboardingData } from "../types";

interface Props {
  data: OnboardingData;
  onLaunch: () => void;
  onBack: () => void;
}

function formatCurrency(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString()}`;
  }
}

interface SummaryItem {
  icon: React.ElementType;
  label: string;
  value: string;
  ok: boolean;
}

export function Step8Ready({ data, onLaunch, onBack }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [launched, setLaunched] = useState(false);

  const items: SummaryItem[] = [
    {
      icon: User,
      label: "Identity",
      value: `${data.fullName} · ${data.email}${data.city ? ` · ${data.city}` : ""}`,
      ok: !!data.fullName && !!data.email,
    },
    {
      icon: Target,
      label: "Target roles",
      value: data.targetRoles.length > 0
        ? `${data.targetRoles.slice(0, 3).join(", ")}${data.targetRoles.length > 3 ? ` +${data.targetRoles.length - 3} more` : ""}`
        : "Not set",
      ok: data.targetRoles.length > 0,
    },
    {
      icon: Banknote,
      label: "Compensation",
      value: `${formatCurrency(data.salaryExpectationMin, data.salaryExpectationCurrency)} – ${formatCurrency(data.salaryExpectationMax, data.salaryExpectationCurrency)}${data.remotePreference.length > 0 ? ` · ${data.remotePreference.join(", ")}` : ""}`,
      ok: true,
    },
    {
      icon: FileText,
      label: "CV",
      value: "Upload your PDF resume in Settings → CV Editor after login",
      ok: false,
    },
    {
      icon: Key,
      label: "Anthropic API Key",
      value: data.apiKeyVerified ? "Verified and encrypted ✓" : "Not set — AI features will be unavailable until added",
      ok: data.apiKeyVerified,
    },
    {
      icon: Building2,
      label: "Portal credentials",
      value: data.stepstoneEmail || data.xingEmail
        ? [data.stepstoneEmail && "StepStone", data.xingEmail && "Xing"].filter(Boolean).join(", ") + " configured"
        : "Not set — add in Settings after login",
      ok: !!(data.stepstoneEmail || data.xingEmail),
    },
  ];

  async function handleLaunch() {
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/onboarding/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: data.email,
          password: data.password,
          fullName: data.fullName,
          city: data.city,
          headline: data.headline,
          professionalSummary: data.professionalSummary,
          currentRole: data.currentRole,
          targetRoles: data.targetRoles,
          salaryExpectationMin: data.salaryExpectationMin,
          salaryExpectationMax: data.salaryExpectationMax,
          salaryExpectationCurrency: data.salaryExpectationCurrency,
          remotePreference: data.remotePreference.join(", "),
          apiKey: data.apiKeyVerified ? data.apiKey : undefined,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(typeof body.error === "string" ? body.error : "Something went wrong. Please try again.");
        setLoading(false);
        return;
      }

      setLaunched(true);
      setLoading(false);
      setTimeout(onLaunch, 1000);
    } catch {
      setError("Network error. Check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl w-full mx-auto">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-start gap-6 pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
          <div
            className="w-16 h-16 border-2 flex items-center justify-center shrink-0"
            style={{
              borderColor: launched ? "var(--positive)" : "var(--accent)",
              background: launched ? "var(--positive)" : "var(--accent)",
            }}
          >
            <Check size={28} style={{ color: "var(--accent-fg)" }} strokeWidth={3} />
          </div>
          <div>
            <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
              Step 8 of 8
            </p>
            <h2 className="text-3xl font-semibold tracking-tight">
              {launched ? "Launching your workspace…" : "Everything's ready."}
            </h2>
            <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
              {launched
                ? "Creating your account and redirecting you to the dashboard."
                : "Review your setup below, then launch Dossier."}
            </p>
          </div>
        </div>
      </div>

      {/* Summary checklist */}
      <div className="border-2 mb-6" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
        {items.map((item, i) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className={`flex items-start gap-4 px-5 py-4 ${i > 0 ? "border-t-2" : ""}`}
              style={{ borderColor: "var(--border)" }}
            >
              <div
                className="w-7 h-7 border-2 flex items-center justify-center shrink-0 mt-0.5"
                style={{
                  borderColor: item.ok ? "var(--positive)" : "var(--border)",
                  background: item.ok ? "var(--positive)" : "transparent",
                }}
              >
                {item.ok
                  ? <Check size={12} style={{ color: "var(--accent-fg)" }} strokeWidth={3} />
                  : <Icon size={12} style={{ color: "var(--muted)" }} />
                }
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-mono uppercase tracking-wider mb-0.5" style={{ color: "var(--muted)" }}>
                  {item.label}
                </p>
                <p className="text-sm font-mono truncate" style={{ color: item.ok ? "var(--fg)" : "var(--muted)" }}>
                  {item.value}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {error && (
        <p className="text-xs font-mono border-l-2 pl-3 py-1 mb-4" style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}>
          {error}
        </p>
      )}

      <div className="flex gap-3">
        <button
          onClick={onBack}
          disabled={loading || launched}
          className="px-5 py-2.5 text-sm font-mono border-2 transition-colors disabled:opacity-40"
          style={{ borderColor: "var(--border)", color: "var(--fg)", background: "transparent" }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "var(--surface-2)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
        >
          ← Back
        </button>
        <button
          onClick={handleLaunch}
          disabled={loading || launched}
          className="flex-1 py-3 text-sm font-semibold tracking-wide transition-colors disabled:opacity-50"
          style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
          onMouseEnter={(e) => !(loading || launched) && (e.currentTarget.style.background = "var(--accent-hover)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "var(--accent)")}
        >
          {loading ? "Creating your account…" : launched ? "Launching…" : "Launch dashboard →"}
        </button>
      </div>
    </div>
  );
}
