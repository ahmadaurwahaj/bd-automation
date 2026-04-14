"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { StepProps } from "../types";

export function Step7Portals({ data, update, onNext, onBack }: StepProps) {
  const [chip, setChip] = useState("");

  function addKeyword() {
    const val = chip.trim();
    if (val && !data.keywords.includes(val)) {
      update({ keywords: [...data.keywords, val] });
    }
    setChip("");
  }

  function removeKeyword(k: string) {
    update({ keywords: data.keywords.filter((x) => x !== k) });
  }

  const inputClass = "w-full border-2 px-3 py-2.5 text-sm outline-none font-mono transition-colors";
  const inputStyle = { background: "var(--surface)", borderColor: "var(--border)", color: "var(--fg)" };

  return (
    <div className="max-w-lg w-full mx-auto">
      <div className="mb-8 pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
          Step 7 of 8
        </p>
        <h2 className="text-3xl font-semibold tracking-tight">Portal scanner</h2>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          45+ companies are pre-configured. Customize the keywords to filter job titles.
        </p>
      </div>

      {/* Keywords */}
      <div className="mb-8">
        <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
          Title keywords <span className="normal-case tracking-normal" style={{ color: "var(--muted)" }}>(press Enter to add)</span>
        </label>
        <div className="flex flex-wrap gap-2 mb-3 min-h-8">
          {data.keywords.map((k) => (
            <span
              key={k}
              className="flex items-center gap-1 px-2 py-1 text-xs font-mono border-2"
              style={{ borderColor: "var(--accent)", background: "var(--surface-2)", color: "var(--fg)" }}
            >
              {k}
              <button onClick={() => removeKeyword(k)} style={{ color: "var(--muted)" }}>
                <X size={10} />
              </button>
            </span>
          ))}
          {data.keywords.length === 0 && (
            <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>
              Using defaults (AI, ML, LLM, Agent…)
            </span>
          )}
        </div>
        <input
          className={inputClass}
          style={inputStyle}
          value={chip}
          onChange={(e) => setChip(e.target.value)}
          onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
          onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addKeyword(); } }}
          placeholder="e.g. Machine Learning, Data Scientist, AI Product…"
        />
      </div>

      {/* Min score */}
      <div className="border-2 p-5 mb-8" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <label className="block text-xs font-mono uppercase tracking-widest mb-4" style={{ color: "var(--muted)" }}>
          Minimum score threshold
        </label>
        <div className="flex items-center gap-4 mb-2">
          <span className="text-3xl font-mono font-semibold">{data.minScore.toFixed(1)}</span>
          <span className="text-sm font-mono" style={{ color: "var(--muted)" }}>/ 5.0</span>
          <span
            className="text-xs font-mono px-2 py-1 border-2"
            style={{
              borderColor: data.minScore >= 4 ? "var(--positive)" : data.minScore >= 3.5 ? "var(--accent)" : "var(--negative)",
              color: data.minScore >= 4 ? "var(--positive)" : data.minScore >= 3.5 ? "var(--accent)" : "var(--negative)",
              background: "var(--surface)",
            }}
          >
            {data.minScore >= 4 ? "High bar" : data.minScore >= 3.5 ? "Balanced" : "Broad search"}
          </span>
        </div>
        <input
          type="range"
          min={1}
          max={5}
          step={0.5}
          value={data.minScore}
          onChange={(e) => update({ minScore: parseFloat(e.target.value) })}
          className="w-full"
          style={{ "--pct": `${((data.minScore - 1) / (5 - 1)) * 100}%` } as React.CSSProperties}
        />
        <div className="flex justify-between mt-1">
          <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>1.0 — All offers</span>
          <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>5.0 — Perfect fit only</span>
        </div>
        <p className="text-xs font-mono mt-3 border-t-2 pt-3" style={{ borderColor: "var(--border)", color: "var(--muted)" }}>
          Offers scoring below this threshold are flagged as low priority. Recommended: 3.5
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
