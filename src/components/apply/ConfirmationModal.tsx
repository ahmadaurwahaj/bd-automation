"use client";

import { useState } from "react";
import Image from "next/image";
import { X, Send, AlertTriangle, ImageOff, Loader2 } from "lucide-react";
import { FieldSummaryList } from "./FieldSummaryList";

interface FieldEntry {
  label: string;
  value: string;
  status: "filled" | "warning" | "skipped";
}

interface ConfirmationModalProps {
  applicationId: string;
  automationSessionId: string;
  screenshot: string | null;
  fieldSummary: FieldEntry[];
  warnings: string[];
  onConfirmed: () => void;
  onCancelled: () => void;
}

export function ConfirmationModal({
  applicationId,
  automationSessionId,
  screenshot,
  fieldSummary,
  warnings,
  onConfirmed,
  onCancelled,
}: ConfirmationModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const screenshotSrc = screenshot?.startsWith("data:")
    ? screenshot
    : screenshot
      ? `data:image/png;base64,${screenshot}`
      : null;

  async function handleConfirm() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/apply/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId, automationSessionId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Submit failed");
      // Submit is async — parent polls for SUBMITTED state
      onConfirmed();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Submit failed");
      setSubmitting(false);
    }
  }

  async function handleCancel() {
    setCancelling(true);
    try {
      await fetch("/api/apply/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId, automationSessionId }),
      });
    } finally {
      setCancelling(false);
      onCancelled();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(5,42,30,0.6)" }}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto border-2 flex flex-col"
        style={{ background: "var(--surface)", borderColor: "var(--border)" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b-2 flex-shrink-0" style={{ borderColor: "var(--border)" }}>
          <div>
            <p className="text-xs font-mono uppercase tracking-widest" style={{ color: "var(--muted)" }}>
              Review Before Submit
            </p>
            <h2 className="text-xl font-semibold tracking-tight mt-0.5">Confirm Application</h2>
          </div>
          <button
            onClick={handleCancel}
            className="p-1.5 border-2 transition-colors"
            style={{ borderColor: "var(--border)", color: "var(--muted)" }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--negative)"; e.currentTarget.style.color = "var(--negative)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
          >
            <X size={14} />
          </button>
        </div>

        <div className="p-6 space-y-6 flex-1">
          {/* Screenshot */}
          <div>
            <p className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: "var(--muted)" }}>
              Form Preview
            </p>
            {screenshotSrc ? (
              <Image
                src={screenshotSrc}
                alt="Form screenshot"
                width={900}
                height={600}
                unoptimized
                className="w-full border-2 object-cover"
                style={{ borderColor: "var(--border)", maxHeight: 300, height: "auto" }}
              />
            ) : (
              <div
                className="flex flex-col items-center justify-center py-12 border-2"
                style={{ borderColor: "var(--border)", background: "var(--bg-2)" }}
              >
                <ImageOff size={24} style={{ color: "var(--muted)" }} />
                <p className="text-xs font-mono mt-2" style={{ color: "var(--muted)" }}>
                  No screenshot (running in dummy mode)
                </p>
              </div>
            )}
          </div>

          {/* Field Summary */}
          <div>
            <p className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: "var(--muted)" }}>
              Field Summary
            </p>
            <FieldSummaryList fields={fieldSummary} />
          </div>

          {/* Warnings */}
          {warnings.length > 0 && (
            <div className="border-2 border-l-4 p-4" style={{ borderColor: "var(--border)", borderLeftColor: "var(--accent)", background: "var(--surface)" }}>
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle size={13} style={{ color: "var(--accent)" }} />
                <p className="text-xs font-mono uppercase tracking-widest" style={{ color: "var(--accent)" }}>Warnings</p>
              </div>
              {warnings.map((w, i) => (
                <p key={i} className="text-xs font-mono" style={{ color: "var(--muted)" }}>• {w}</p>
              ))}
            </div>
          )}

          {/* Error */}
          {error && (
            <p className="text-xs font-mono border-l-2 pl-3 py-1" style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}>
              {error}
            </p>
          )}

        </div>

        {/* Actions */}
        <div className="flex items-center gap-3 px-6 py-4 border-t-2 flex-shrink-0" style={{ borderColor: "var(--border)" }}>
          <button
            id="apply-cancel-btn"
            onClick={handleCancel}
            disabled={cancelling || submitting}
            className="flex-1 px-5 py-2.5 text-sm font-mono border-2 transition-colors disabled:opacity-50"
            style={{ borderColor: "var(--border)", color: "var(--fg)", background: "transparent" }}
            onMouseEnter={(e) => { e.currentTarget.style.background = "var(--surface-2)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
          >
            {cancelling ? "Cancelling..." : "Cancel"}
          </button>
          <button
            id="apply-confirm-btn"
            onClick={handleConfirm}
            disabled={submitting || cancelling}
            className="flex-1 flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold tracking-wide transition-colors disabled:opacity-50"
            style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
            onMouseEnter={(e) => { if (!submitting) e.currentTarget.style.background = "var(--accent-hover)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "var(--accent)"; }}
          >
            {submitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            {submitting ? "Submitting..." : "Confirm and Submit →"}
          </button>
        </div>
      </div>
    </div>
  );
}
