"use client";

import { StepProps } from "../types";

const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "CHF", "JPY"];
const REMOTE_OPTIONS = ["Remote", "Hybrid", "On-site", "Flexible / Open to all"];

function formatCurrency(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString()}`;
  }
}

function pct(value: number, min: number, max: number) {
  return `${((value - min) / (max - min)) * 100}%`;
}

export function Step3Compensation({ data, update, onNext, onBack }: StepProps) {
  const min = data.salaryExpectationMin;
  const max = data.salaryExpectationMax;

  const isJPY = data.salaryExpectationCurrency === "JPY";
  const rangeMax = isJPY ? 30_000_000 : 500_000;
  const rangeMin = isJPY ? 1_000_000 : 30_000;
  const step = isJPY ? 100_000 : 5_000;

  function handleMinChange(v: number) {
    update({ salaryExpectationMin: Math.min(v, max - step) });
  }
  function handleMaxChange(v: number) {
    update({ salaryExpectationMax: Math.max(v, min + step) });
  }

  function toggleRemote(option: string) {
    if (option === "Flexible / Open to all") {
      // Select all or deselect all
      const allBasic = ["Remote", "Hybrid", "On-site"];
      const hasAll = allBasic.every(o => data.remotePreference.includes(o));
      if (hasAll) {
        update({ remotePreference: [] });
      } else {
        update({ remotePreference: allBasic });
      }
      return;
    }
    const current = data.remotePreference;
    if (current.includes(option)) {
      update({ remotePreference: current.filter(r => r !== option) });
    } else {
      update({ remotePreference: [...current, option] });
    }
  }

  const allSelected = ["Remote", "Hybrid", "On-site"].every(o => data.remotePreference.includes(o));

  return (
    <div className="max-w-lg w-full mx-auto">
      <div className="mb-8 pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
          Step 3 of 8
        </p>
        <h2 className="text-3xl font-semibold tracking-tight">Compensation</h2>
      </div>

      {/* Currency */}
      <div className="mb-6">
        <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
          Currency
        </label>
        <div className="flex flex-wrap gap-2">
          {CURRENCIES.map((c) => (
            <button
              key={c}
              onClick={() => update({ salaryExpectationCurrency: c })}
              className="px-3 py-1.5 text-xs font-mono border-2 transition-colors"
              style={{
                borderColor: data.salaryExpectationCurrency === c ? "var(--accent)" : "var(--border)",
                background: data.salaryExpectationCurrency === c ? "var(--accent)" : "var(--surface)",
                color: data.salaryExpectationCurrency === c ? "var(--accent-fg)" : "var(--fg)",
              }}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Salary range */}
      <div className="border-2 p-5 mb-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <label className="block text-xs font-mono uppercase tracking-widest mb-5" style={{ color: "var(--muted)" }}>
          Target salary range
        </label>

        {/* Floor slider */}
        <div className="mb-6">
          <div className="flex justify-between mb-2">
            <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>Floor</span>
            <span className="text-sm font-mono font-semibold" style={{ color: "var(--fg)" }}>
              {formatCurrency(min, data.salaryExpectationCurrency)}
            </span>
          </div>
          <input
            type="range"
            min={rangeMin}
            max={rangeMax}
            step={step}
            value={min}
            onChange={(e) => handleMinChange(parseInt(e.target.value))}
            className="w-full"
            style={{ "--pct": pct(min, rangeMin, rangeMax) } as React.CSSProperties}
          />
          <div className="flex justify-between mt-1">
            <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>{formatCurrency(rangeMin, data.salaryExpectationCurrency)}</span>
            <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>{formatCurrency(rangeMax, data.salaryExpectationCurrency)}</span>
          </div>
        </div>

        {/* Ceiling slider */}
        <div>
          <div className="flex justify-between mb-2">
            <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>Ceiling</span>
            <span className="text-sm font-mono font-semibold" style={{ color: "var(--fg)" }}>
              {formatCurrency(max, data.salaryExpectationCurrency)}
            </span>
          </div>
          <input
            type="range"
            min={rangeMin}
            max={rangeMax}
            step={step}
            value={max}
            onChange={(e) => handleMaxChange(parseInt(e.target.value))}
            className="w-full"
            style={{ "--pct": pct(max, rangeMin, rangeMax) } as React.CSSProperties}
          />
          <div className="flex justify-between mt-1">
            <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>{formatCurrency(rangeMin, data.salaryExpectationCurrency)}</span>
            <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>{formatCurrency(rangeMax, data.salaryExpectationCurrency)}</span>
          </div>
        </div>

        {/* Range summary bar */}
        <div className="mt-5 pt-4 border-t-2 flex items-center gap-3" style={{ borderColor: "var(--border)" }}>
          <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>Range</span>
          <div className="flex-1 h-1.5 relative" style={{ background: "var(--border)" }}>
            <div
              className="absolute h-full"
              style={{
                background: "var(--accent)",
                left: pct(min, rangeMin, rangeMax),
                right: `${100 - parseFloat(pct(max, rangeMin, rangeMax))}%`,
              }}
            />
          </div>
          <span className="text-xs font-mono font-semibold" style={{ color: "var(--fg)" }}>
            {formatCurrency(min, data.salaryExpectationCurrency)} – {formatCurrency(max, data.salaryExpectationCurrency)}
          </span>
        </div>
      </div>

      {/* Work arrangement — multi-select */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-mono uppercase tracking-wider" style={{ color: "var(--muted)" }}>
            Work arrangement
          </label>
          <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>
            Select all that apply
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {REMOTE_OPTIONS.map((r) => {
            const isFlexible = r === "Flexible / Open to all";
            const selected = isFlexible ? allSelected : data.remotePreference.includes(r);
            return (
              <button
                key={r}
                onClick={() => toggleRemote(r)}
                className="py-3 px-4 text-sm border-2 transition-colors text-left flex items-center gap-2"
                style={{
                  borderColor: selected ? "var(--accent)" : "var(--border)",
                  background: selected ? "var(--surface-2)" : "var(--surface)",
                  color: selected ? "var(--accent)" : "var(--fg)",
                  borderLeft: selected ? "4px solid var(--accent)" : undefined,
                }}
              >
                <span
                  className="w-3 h-3 border-2 flex items-center justify-center shrink-0 text-xs"
                  style={{
                    borderColor: selected ? "var(--accent)" : "var(--border)",
                    background: selected ? "var(--accent)" : "transparent",
                    color: "var(--accent-fg)",
                  }}
                >
                  {selected ? "✓" : ""}
                </span>
                {r}
              </button>
            );
          })}
        </div>
        {data.remotePreference.length > 0 && (
          <p className="mt-2 text-xs font-mono" style={{ color: "var(--muted)" }}>
            Selected: {data.remotePreference.join(", ")}
          </p>
        )}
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
