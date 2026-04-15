"use client";

import { Upload } from "lucide-react";
import { StepProps } from "../types";

export function Step5CV({ onNext, onBack }: StepProps) {
  return (
    <div className="max-w-lg w-full mx-auto">
      <div className="mb-8 pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
          Step 5 of 8
        </p>
        <h2 className="text-3xl font-semibold tracking-tight">Your CV</h2>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          Upload your base CV after you&apos;re set up.
        </p>
      </div>

      <div
        className="border-2 border-l-4 p-6 mb-8 flex items-start gap-4"
        style={{ borderColor: "var(--border)", borderLeftColor: "var(--accent)", background: "var(--surface)" }}
      >
        <Upload size={20} className="flex-shrink-0 mt-0.5" style={{ color: "var(--accent)" }} />
        <div>
          <p className="text-sm font-semibold mb-1" style={{ color: "var(--fg)" }}>Upload a PDF in Settings</p>
          <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
            Your base CV must be a PDF exported from Word, Google Docs, or LibreOffice — not a scan.
            Upload it after registration under <strong>Settings → CV Editor</strong>.
            Dossier checks ATS compatibility automatically on upload.
          </p>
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
