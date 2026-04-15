"use client";

import { useEffect, useRef } from "react";
import { StepProps } from "../types";

export function Step4Story({ data, update, onNext, onBack }: StepProps) {
  const headlineRef = useRef<HTMLInputElement>(null);

  useEffect(() => { headlineRef.current?.focus(); }, []);

  const inputClass = "w-full border-2 px-3 py-2.5 text-sm outline-none font-mono transition-colors";
  const inputStyle = { background: "var(--surface)", borderColor: "var(--border)", color: "var(--fg)" };
  const focusIn = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => (e.target.style.borderColor = "var(--accent)");
  const focusOut = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => (e.target.style.borderColor = "var(--border)");

  return (
    <div className="max-w-lg w-full mx-auto">
      <div className="mb-8 pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
          Step 4 of 8
        </p>
        <h2 className="text-3xl font-semibold tracking-tight">Your story</h2>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          This is what makes you different from every other candidate.
        </p>
      </div>

      <div className="space-y-6">
        {/* Headline */}
        <div>
          <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
            Professional headline
          </label>
          <input
            ref={headlineRef}
            className={inputClass}
            style={inputStyle}
            value={data.headline}
            onChange={(e) => update({ headline: e.target.value })}
            onFocus={focusIn}
            onBlur={focusOut}
            placeholder="Senior AI Engineer | LLMOps & Agent Systems"
          />
          {data.headline && (
            <p className="mt-2 text-xs font-mono px-3 py-2 border-2" style={{ borderColor: "var(--border)", background: "var(--surface-2)", color: "var(--fg)" }}>
              {data.fullName || "You"} — {data.headline}
            </p>
          )}
        </div>

        {/* Professional Summary */}
        <div>
          <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
            Professional summary <span className="normal-case tracking-normal font-sans" style={{ color: "var(--muted)" }}>(optional)</span>
          </label>
          <textarea
            rows={4}
            className="w-full border-2 px-3 py-2.5 text-sm outline-none font-mono transition-colors resize-none"
            style={inputStyle}
            value={data.professionalSummary}
            onChange={(e) => update({ professionalSummary: e.target.value })}
            onFocus={focusIn}
            onBlur={focusOut}
            placeholder="A few sentences about your background, what you do best, and what you're looking for next."
          />
        </div>
      </div>

      <div className="flex gap-3 mt-8">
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
          style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "var(--accent-hover)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "var(--accent)")}
        >
          Continue →
        </button>
      </div>
    </div>
  );
}
