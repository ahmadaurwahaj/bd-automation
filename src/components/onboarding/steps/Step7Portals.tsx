"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { StepProps } from "../types";

export function Step7Portals({ data, update, onNext, onBack }: StepProps) {
  const [showStepstone, setShowStepstone] = useState(false);
  const [showXing, setShowXing] = useState(false);

  const inputClass = "w-full border-2 px-3 py-2.5 text-sm outline-none font-mono transition-colors";
  const inputStyle = { background: "var(--surface)", borderColor: "var(--border)", color: "var(--fg)" };
  const focusIn = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = "var(--accent)");
  const focusOut = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = "var(--border)");

  return (
    <div className="max-w-lg w-full mx-auto">
      <div className="mb-8 pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
          Step 7 of 8
        </p>
        <h2 className="text-3xl font-semibold tracking-tight">Portal credentials</h2>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          Optional. Dossier uses these to log in and fill application forms automatically. Credentials are encrypted and never transmitted outside your machine.
        </p>
      </div>

      {/* StepStone */}
      <div className="border-2 p-5 mb-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-4" style={{ color: "var(--muted)" }}>
          StepStone
        </p>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
              Email
            </label>
            <input
              type="email"
              className={inputClass}
              style={inputStyle}
              value={data.stepstoneEmail}
              onChange={(e) => update({ stepstoneEmail: e.target.value })}
              onFocus={focusIn}
              onBlur={focusOut}
              placeholder="your@email.com"
            />
          </div>
          <div>
            <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
              Password
            </label>
            <div className="relative">
              <input
                type={showStepstone ? "text" : "password"}
                className={inputClass + " pr-10"}
                style={inputStyle}
                value={data.stepstonePassword}
                onChange={(e) => update({ stepstonePassword: e.target.value })}
                onFocus={focusIn}
                onBlur={focusOut}
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowStepstone((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2"
                style={{ color: "var(--muted)" }}
              >
                {showStepstone ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Xing */}
      <div className="border-2 p-5 mb-8" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-4" style={{ color: "var(--muted)" }}>
          Xing
        </p>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
              Email
            </label>
            <input
              type="email"
              className={inputClass}
              style={inputStyle}
              value={data.xingEmail}
              onChange={(e) => update({ xingEmail: e.target.value })}
              onFocus={focusIn}
              onBlur={focusOut}
              placeholder="your@email.com"
            />
          </div>
          <div>
            <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
              Password
            </label>
            <div className="relative">
              <input
                type={showXing ? "text" : "password"}
                className={inputClass + " pr-10"}
                style={inputStyle}
                value={data.xingPassword}
                onChange={(e) => update({ xingPassword: e.target.value })}
                onFocus={focusIn}
                onBlur={focusOut}
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowXing((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2"
                style={{ color: "var(--muted)" }}
              >
                {showXing ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex gap-3">
        <button
          onClick={onBack}
          className="px-5 py-2.5 text-sm font-mono border-2 transition-colors"
          style={{ borderColor: "var(--border)", color: "var(--fg)", background: "transparent" }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "var(--surface-2)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
        >
          Back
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
