"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { StepProps } from "../types";

const SUPERPOWER_PRESETS = [
  "System design", "LLM fine-tuning", "RAG pipelines", "Agent orchestration",
  "Leadership", "Public speaking", "Technical writing", "Cross-functional",
  "0→1 products", "Scaling teams", "Open source", "Data pipelines",
  "Customer empathy", "Startup experience", "Enterprise sales", "API design",
  "Performance optimization", "Security", "Machine learning", "Prompt engineering",
];

export function Step4Story({ data, update, onNext, onBack }: StepProps) {
  const headlineRef = useRef<HTMLInputElement>(null);
  const [chip, setChip] = useState("");

  useEffect(() => { headlineRef.current?.focus(); }, []);

  function addChip(val?: string) {
    const v = (val ?? chip).trim();
    if (v && data.superpowers.length < 8 && !data.superpowers.includes(v)) {
      update({ superpowers: [...data.superpowers, v] });
    }
    if (!val) setChip("");
  }

  function removeChip(s: string) {
    update({ superpowers: data.superpowers.filter((x) => x !== s) });
  }

  const inputClass = "w-full border-2 px-3 py-2.5 text-sm outline-none font-mono transition-colors";
  const inputStyle = { background: "var(--surface)", borderColor: "var(--border)", color: "var(--fg)" };
  const focusIn = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => (e.target.style.borderColor = "var(--accent)");
  const focusOut = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => (e.target.style.borderColor = "var(--border)");

  const available = SUPERPOWER_PRESETS.filter(p => !data.superpowers.includes(p));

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

        {/* Narrative */}
        <div>
          <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
            What makes you different? <span className="normal-case tracking-normal font-sans" style={{ color: "var(--muted)" }}>(optional)</span>
          </label>
          <textarea
            rows={3}
            className="w-full border-2 px-3 py-2.5 text-sm outline-none font-mono transition-colors resize-none"
            style={inputStyle}
            value={data.narrative}
            onChange={(e) => update({ narrative: e.target.value })}
            onFocus={focusIn}
            onBlur={focusOut}
            placeholder="e.g. Built a RAG system that processed 10M docs. Led a team of 5. Sold my side project to a competitor."
          />
        </div>

        {/* Superpowers */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-mono uppercase tracking-wider" style={{ color: "var(--muted)" }}>
              Superpowers
            </label>
            <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>
              {data.superpowers.length}/8
            </span>
          </div>

          {/* Selected chips */}
          {data.superpowers.length > 0 && (
            <div className="flex gap-2 mb-3 flex-wrap p-3 border-2" style={{ borderColor: "var(--accent)", background: "var(--surface-2)" }}>
              {data.superpowers.map((s) => (
                <span
                  key={s}
                  className="flex items-center gap-1 px-2 py-1 text-xs font-mono border-2"
                  style={{ borderColor: "var(--accent)", background: "var(--surface)", color: "var(--fg)" }}
                >
                  {s}
                  <button onClick={() => removeChip(s)} style={{ color: "var(--muted)" }}>
                    <X size={10} />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Custom input */}
          {data.superpowers.length < 8 && (
            <input
              className={inputClass + " mb-3"}
              style={inputStyle}
              value={chip}
              onChange={(e) => setChip(e.target.value)}
              onFocus={focusIn}
              onBlur={focusOut}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addChip(); } }}
              placeholder="Type a skill and press Enter…"
            />
          )}

          {/* Preset suggestions */}
          {data.superpowers.length < 8 && available.length > 0 && (
            <div>
              <p className="text-xs font-mono mb-2" style={{ color: "var(--muted)" }}>Quick-add suggestions:</p>
              <div className="flex flex-wrap gap-1.5">
                {available.slice(0, 12).map((p) => (
                  <button
                    key={p}
                    onClick={() => addChip(p)}
                    className="px-2 py-1 text-xs font-mono border-2 transition-colors"
                    style={{ borderColor: "var(--border)", background: "var(--surface)", color: "var(--muted)" }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = "var(--accent)";
                      e.currentTarget.style.color = "var(--accent)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = "var(--border)";
                      e.currentTarget.style.color = "var(--muted)";
                    }}
                  >
                    + {p}
                  </button>
                ))}
              </div>
            </div>
          )}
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
