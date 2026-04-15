"use client";

import { useState } from "react";
import { Bot, Loader2, CheckCircle } from "lucide-react";
import { ConfirmationModal } from "./ConfirmationModal";

interface FieldEntry {
  label: string;
  value: string;
  status: "filled" | "warning" | "skipped";
}

interface ApplyButtonProps {
  jobId: string;
  hasTailoredCV: boolean;
  jobStatus: string;
}

type ApplyState = "idle" | "preparing" | "confirming" | "applied";

export function ApplyButton({ jobId, hasTailoredCV, jobStatus }: ApplyButtonProps) {
  const [state, setState] = useState<ApplyState>(
    jobStatus === "APPLIED" ? "applied" : "idle"
  );
  const [modal, setModal] = useState<{
    sessionId: string;
    screenshot: string | null;
    fieldSummary: FieldEntry[];
    warnings: string[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmationRef, setConfirmationRef] = useState<string | null>(null);

  const isDisabled = !hasTailoredCV || state === "applied" || state === "preparing" || state === "confirming";

  async function handleApply() {
    setError(null);
    setState("preparing");

    try {
      const res = await fetch("/api/apply/prepare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Preparation failed");

      setModal({
        sessionId: data.sessionId,
        screenshot: data.screenshot,
        fieldSummary: data.fieldSummary,
        warnings: data.warnings,
      });
      setState("confirming");
    } catch (e: any) {
      setError(e.message);
      setState("idle");
    }
  }

  function handleConfirmed(ref?: string) {
    setModal(null);
    setState("applied");
    setConfirmationRef(ref ?? null);
  }

  function handleCancelled() {
    setModal(null);
    setState("idle");
  }

  if (state === "applied") {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2 px-4 py-2.5 border-2" style={{ borderColor: "var(--positive)", background: "var(--surface)" }}>
          <CheckCircle size={14} style={{ color: "var(--positive)" }} />
          <span className="text-sm font-semibold" style={{ color: "var(--positive)" }}>Applied ✓</span>
        </div>
        {confirmationRef && (
          <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
            Ref: {confirmationRef}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        id="apply-btn"
        onClick={handleApply}
        disabled={isDisabled}
        title={!hasTailoredCV ? "Export your tailored CV first" : undefined}
        className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold tracking-wide transition-colors disabled:opacity-40"
        style={{ background: "var(--fg)", color: "var(--surface)" }}
        onMouseEnter={(e) => { if (!isDisabled) e.currentTarget.style.background = "var(--accent)"; e.currentTarget.style.color = "var(--accent-fg)"; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = "var(--fg)"; e.currentTarget.style.color = "var(--surface)"; }}
      >
        {state === "preparing" ? <Loader2 size={14} className="animate-spin" /> : <Bot size={14} />}
        {state === "preparing" ? "Preparing..." : "Auto-Apply →"}
      </button>
      {!hasTailoredCV && (
        <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
          Export your CV to unlock
        </p>
      )}
      {error && (
        <p className="text-xs font-mono border-l-2 pl-3 py-1" style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}>
          {error}
        </p>
      )}

      {modal && (
        <ConfirmationModal
          jobId={jobId}
          sessionId={modal.sessionId}
          screenshot={modal.screenshot}
          fieldSummary={modal.fieldSummary}
          warnings={modal.warnings}
          onConfirmed={handleConfirmed}
          onCancelled={handleCancelled}
        />
      )}
    </div>
  );
}
