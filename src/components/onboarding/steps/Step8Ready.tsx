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
      value: `${data.fullName} · ${data.email}${data.location ? ` · ${data.location}` : ""}`,
      ok: !!data.fullName && !!data.email,
    },
    {
      icon: Target,
      label: "Target roles",
      value: data.targetRoles.length > 0
        ? `${data.targetRoles.slice(0, 3).join(", ")}${data.targetRoles.length > 3 ? ` +${data.targetRoles.length - 3} more` : ""} · ${data.seniority}`
        : "Not set",
      ok: data.targetRoles.length > 0,
    },
    {
      icon: Banknote,
      label: "Compensation",
      value: `${formatCurrency(data.compensationMin, data.compensationCurrency)} – ${formatCurrency(data.compensationMax, data.compensationCurrency)}${data.remotePreference.length > 0 ? ` · ${data.remotePreference.join(", ")}` : ""}`,
      ok: true,
    },
    {
      icon: FileText,
      label: "CV",
      value: data.cvContent ? `${data.cvContent.length.toLocaleString()} characters loaded` : "Not provided — you can add it in Settings",
      ok: !!data.cvContent,
    },
    {
      icon: Key,
      label: "Anthropic API Key",
      value: data.apiKeyVerified ? "Verified and encrypted ✓" : "Not set — AI features will be unavailable until added",
      ok: data.apiKeyVerified,
    },
    {
      icon: Building2,
      label: "Portal scanner",
      value: "45+ companies pre-configured" + (data.keywords.length > 0 ? ` · ${data.keywords.length} custom keywords` : ""),
      ok: true,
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
          location: data.location,
          headline: data.headline,
          narrative: data.narrative,
          superpowers: data.superpowers,
          archetypes: data.targetRoles,
          seniority: data.seniority,
          targetRoles: data.targetRoles,
          compensationMin: data.compensationMin.toString(),
          compensationMax: data.compensationMax.toString(),
          compensationCurrency: data.compensationCurrency,
          remotePreference: data.remotePreference.join(", "),
          cvContent: data.cvContent,
          apiKey: data.apiKeyVerified ? data.apiKey : undefined,
          keywords: data.keywords,
          minScore: data.minScore,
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
                ? "Setting up your files and redirecting you to the dashboard."
                : "Review your setup below, then launch your job search pipeline."}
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

      {/* Superpowers preview */}
      {data.superpowers.length > 0 && (
        <div className="border-2 p-4 mb-6" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
          <p className="text-xs font-mono uppercase tracking-wider mb-3" style={{ color: "var(--muted)" }}>Your superpowers</p>
          <div className="flex flex-wrap gap-2">
            {data.superpowers.map(s => (
              <span
                key={s}
                className="px-2 py-1 text-xs font-mono border-2"
                style={{ borderColor: "var(--accent)", background: "var(--surface-2)", color: "var(--fg)" }}
              >
                {s}
              </span>
            ))}
          </div>
        </div>
      )}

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
          {loading ? "Creating your workspace…" : launched ? "Launching…" : "Launch dashboard →"}
        </button>
      </div>
    </div>
  );
}
