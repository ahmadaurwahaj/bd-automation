"use client";

import { useState } from "react";
import { FileText, ClipboardPaste, PenLine } from "lucide-react";
import { StepProps } from "../types";

const SCRATCH_TEMPLATE = `# Your Name

your@email.com · Location · LinkedIn

## Summary

_Describe what makes you unique in 2-3 sentences._

## Experience

### Job Title · Company Name
_Month Year – Present_

- Key achievement with measurable impact
- Another accomplishment

## Education

### Degree · University
_Year_

## Skills

_List your top skills, technologies, and tools._
`;

export function Step5CV({ data, update, onNext, onBack }: StepProps) {
  const [showPreview, setShowPreview] = useState(false);

  function selectMethod(method: "paste" | "scratch") {
    if (method === "scratch" && !data.cvContent) {
      update({ cvMethod: method, cvContent: SCRATCH_TEMPLATE });
    } else {
      update({ cvMethod: method });
    }
  }

  const textareaStyle = { background: "var(--surface)", borderColor: "var(--border)", color: "var(--fg)" };

  return (
    <div className="max-w-2xl w-full mx-auto">
      <div className="mb-8 pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
          Step 5 of 8
        </p>
        <h2 className="text-3xl font-semibold tracking-tight">Your CV</h2>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          This becomes the source of truth for all AI evaluations and PDF generation.
        </p>
      </div>

      {/* Method selector */}
      {!data.cvMethod && (
        <div className="grid grid-cols-3 gap-3 mb-6">
          {[
            { id: "paste" as const, label: "Paste CV", desc: "Copy-paste your existing CV text", icon: ClipboardPaste },
            { id: "scratch" as const, label: "Start fresh", desc: "Fill in a structured template", icon: PenLine },
          ].map(({ id, label, desc, icon: Icon }) => (
            <button
              key={id}
              onClick={() => selectMethod(id)}
              className="p-5 border-2 text-left transition-colors col-span-1"
              style={{ borderColor: "var(--border)", background: "var(--surface)" }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = "var(--accent)")}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = "var(--border)")}
            >
              <Icon size={20} className="mb-3" style={{ color: "var(--accent)" }} />
              <p className="text-sm font-semibold mb-1">{label}</p>
              <p className="text-xs" style={{ color: "var(--muted)" }}>{desc}</p>
            </button>
          ))}
          <button
            onClick={onNext}
            className="p-5 border-2 text-left transition-colors col-span-1"
            style={{ borderColor: "var(--border)", background: "var(--surface)" }}
            onMouseEnter={(e) => (e.currentTarget.style.borderColor = "var(--border-strong)")}
            onMouseLeave={(e) => (e.currentTarget.style.borderColor = "var(--border)")}
          >
            <FileText size={20} className="mb-3" style={{ color: "var(--muted)" }} />
            <p className="text-sm font-semibold mb-1">Skip for now</p>
            <p className="text-xs" style={{ color: "var(--muted)" }}>Add your CV later in Settings</p>
          </button>
        </div>
      )}

      {/* Paste / Scratch input */}
      {data.cvMethod && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-mono uppercase tracking-widest" style={{ color: "var(--muted)" }}>
              {data.cvMethod === "paste" ? "Paste your CV" : "Build your CV"}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowPreview((v) => !v)}
                className="text-xs font-mono border-2 px-3 py-1 transition-colors"
                style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
              >
                {showPreview ? "Edit" : "Preview"}
              </button>
              <button
                onClick={() => update({ cvMethod: "", cvContent: "" })}
                className="text-xs font-mono border-2 px-3 py-1 transition-colors"
                style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
              >
                Change
              </button>
            </div>
          </div>

          {showPreview ? (
            <div
              className="border-2 p-4 prose prose-sm max-w-none overflow-auto"
              style={{
                borderColor: "var(--border)",
                background: "var(--surface)",
                color: "var(--fg)",
                minHeight: "300px",
                maxHeight: "400px",
                whiteSpace: "pre-wrap",
                fontFamily: "monospace",
                fontSize: "0.8rem",
              }}
            >
              {data.cvContent || <span style={{ color: "var(--muted)" }}>Nothing yet.</span>}
            </div>
          ) : (
            <textarea
              rows={14}
              className="w-full border-2 px-3 py-2.5 text-sm outline-none font-mono transition-colors resize-none"
              style={textareaStyle}
              value={data.cvContent}
              onChange={(e) => update({ cvContent: e.target.value })}
              onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
              onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
              placeholder={data.cvMethod === "paste" ? "Paste your full CV here — Markdown or plain text, we handle both." : ""}
            />
          )}

          <p className="mt-1 text-xs font-mono text-right" style={{ color: "var(--muted)" }}>
            {data.cvContent.length.toLocaleString()} chars
          </p>
        </div>
      )}

      <div className="flex gap-3 mt-6">
        <button
          onClick={onBack}
          className="px-5 py-2.5 text-sm font-mono border-2 transition-colors"
          style={{ borderColor: "var(--border)", color: "var(--fg)", background: "transparent" }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "var(--surface-2)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
        >
          ← Back
        </button>
        {data.cvMethod && (
          <button
            onClick={onNext}
            className="flex-1 py-2.5 text-sm font-semibold tracking-wide transition-colors"
            style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "var(--accent-hover)")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "var(--accent)")}
          >
            Continue →
          </button>
        )}
      </div>
    </div>
  );
}
