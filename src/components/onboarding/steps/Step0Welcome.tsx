"use client";

import { StepProps } from "../types";

export function Step0Welcome({ onNext }: Pick<StepProps, "onNext">) {
  return (
    <div className="flex flex-col items-center text-center max-w-lg mx-auto">
      <p
        className="text-xs font-mono uppercase tracking-widest mb-8"
        style={{ color: "var(--accent)" }}
      >
        Dossier
      </p>

      <div className="mb-6 border-2 p-6 w-full" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
        <div className="grid grid-cols-3 gap-0 border-2 mb-4" style={{ borderColor: "var(--border)" }}>
          {["Evaluate", "Track", "Land"].map((word, i) => (
            <div
              key={word}
              className="p-4"
              style={{
                background: "var(--surface)",
                borderRight: i < 2 ? "2px solid var(--border)" : undefined,
              }}
            >
              <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
                {word}
              </p>
              <p className="text-2xl font-mono font-semibold">
                {i === 0 ? "740+" : i === 1 ? "100+" : "1"}
              </p>
            </div>
          ))}
        </div>
        <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
          offers evaluated · CVs generated · Head of Applied AI role landed
        </p>
      </div>

      <h1 className="text-4xl font-semibold tracking-tight mb-3" style={{ color: "var(--fg)" }}>
        Your AI-powered job search starts here.
      </h1>
      <p className="text-base mb-10" style={{ color: "var(--muted)" }}>
        Let&apos;s set you up in 2 minutes.
      </p>

      <button
        onClick={onNext}
        className="px-8 py-3 text-sm font-semibold tracking-wide transition-colors"
        style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
        onMouseEnter={(e) => (e.currentTarget.style.background = "var(--accent-hover)")}
        onMouseLeave={(e) => (e.currentTarget.style.background = "var(--accent)")}
      >
        Get started →
      </button>
    </div>
  );
}
