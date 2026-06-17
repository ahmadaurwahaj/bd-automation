"use client";

import { useState, useEffect, useRef } from "react";
import { Bot, Loader2, CheckCircle, AlertCircle, ExternalLink } from "lucide-react";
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

type Stage =
  | "idle"
  | "preparing"   // API called, Inngest job running, polling for READY_FOR_REVIEW
  | "reviewing"   // Modal open — user reviews screenshot + field summary
  | "submitting"  // Modal closed, polling for SUBMITTED
  | "submitted"   // Final success state
  | "failed";     // Error state

interface PollData {
  applicationId: string;
  automationSessionId: string | null;
  status: string;
  currentStep: string | null;
  screenshot: string | null;
  fieldSummary: FieldEntry[] | null;
  warnings: string[];
  liveSessionUrl: string | null;
  confirmationRef: string | null;
  error: string | null;
}

export function ApplyButton({ jobId, hasTailoredCV, jobStatus }: ApplyButtonProps) {
  const [stage, setStage] = useState<Stage>(
    jobStatus === "APPLIED" ? "submitted" : "idle"
  );
  const [applicationId, setApplicationId] = useState<string | null>(null);
  const [automationSessionId, setAutomationSessionId] = useState<string | null>(null);
  const [pollData, setPollData] = useState<PollData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const prepareRequestInFlightRef = useRef(false);

  const isDisabled = !hasTailoredCV || stage === "submitted" || stage === "preparing" || stage === "reviewing" || stage === "submitting";

  // --- Polling ---
  function stopPolling() {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  }

  function startPolling(appId: string) {
    stopPolling();
    pollingRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/apply/status?applicationId=${appId}`);
        if (!res.ok) return;
        const data: PollData = await res.json();
        setPollData(data);

        if (data.status === "READY_FOR_REVIEW") {
          stopPolling();
          setStage("reviewing");
        } else if (data.status === "SUBMITTED") {
          stopPolling();
          setStage("submitted");
        } else if (data.status === "FAILED" || data.status === "EXPIRED" || data.status === "CANCELLED") {
          stopPolling();
          prepareRequestInFlightRef.current = false;
          setError(data.error ?? "Automation failed. Please try again.");
          setStage("failed");
        } else if (data.status === "NEEDS_USER_INPUT") {
          stopPolling();
          prepareRequestInFlightRef.current = false;
          setError(data.error ?? "Manual input is needed before continuing.");
          setStage("reviewing");
        }
      } catch {
        // network hiccup — keep polling
      }
    }, 3000);
  }

  // Cleanup on unmount
  useEffect(() => () => stopPolling(), []);

  // --- Handlers ---
  async function handleApply() {
    if (isDisabled || prepareRequestInFlightRef.current) return;
    prepareRequestInFlightRef.current = true;
    console.log("[ApplyButton] handleApply fired", { jobId, hasTailoredCV, stage });
    setError(null);
    setStage("preparing");
    setPollData(null);

    try {
      console.log("[ApplyButton] POSTing to /api/apply/prepare ...");
      const res = await fetch("/api/apply/prepare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId }),
      });
      const data = await res.json();
      console.log("[ApplyButton] prepare response", res.status, data);
      if (!res.ok) throw new Error(data.message ?? data.error ?? "Preparation failed");

      setApplicationId(data.applicationId);
      setAutomationSessionId(data.automationSessionId);
      console.log("[ApplyButton] starting polling for", data.applicationId);
      startPolling(data.applicationId);
    } catch (e: unknown) {
      console.error("[ApplyButton] handleApply error", e);
      prepareRequestInFlightRef.current = false;
      setError(e instanceof Error ? e.message : "Preparation failed");
      setStage("failed");
    }
  }

  function handleConfirmed() {
    // Modal closed after submitting — poll for SUBMITTED state
    setStage("submitting");
    if (applicationId) startPolling(applicationId);
  }

  async function handleCancelled() {
    stopPolling();
    if (applicationId) {
      await fetch("/api/apply/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId, automationSessionId }),
      }).catch(() => null);
    }
    setPollData(null);
    prepareRequestInFlightRef.current = false;
    setStage("idle");
  }

  // --- Render: Submitted ---
  if (stage === "submitted") {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2 px-4 py-2.5 border-2" style={{ borderColor: "var(--positive)", background: "var(--surface)" }}>
          <CheckCircle size={14} style={{ color: "var(--positive)" }} />
          <span className="text-sm font-semibold" style={{ color: "var(--positive)" }}>Applied ✓</span>
        </div>
        {pollData?.confirmationRef && (
          <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
            Ref: {pollData.confirmationRef}
          </p>
        )}
      </div>
    );
  }

  const liveUrl = pollData?.liveSessionUrl;
  const isNeedsInput = pollData?.status === "NEEDS_USER_INPUT";

  return (
    <div className="flex flex-col gap-2">
      <button
        id="apply-btn"
        onClick={() => { console.log("[ApplyButton] button clicked, isDisabled:", isDisabled, "stage:", stage); void handleApply(); }}
        disabled={isDisabled}
        title={!hasTailoredCV ? "Export your tailored CV first" : undefined}
        style={{
          width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
          padding: "12px 20px", borderRadius: 8, border: "none", cursor: isDisabled ? "not-allowed" : "pointer",
          background: stage === "failed" ? "var(--negative)" : "var(--cta)",
          color: "var(--cta-fg)", fontSize: 14, fontWeight: 600,
          boxShadow: "0 2px 8px rgba(191,91,39,0.28)", transition: "all 0.15s",
          opacity: isDisabled ? 0.6 : 1,
        }}
        onMouseEnter={(e) => { if (!isDisabled) e.currentTarget.style.background = stage === "failed" ? "var(--negative)" : "var(--cta-hover)"; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = stage === "failed" ? "var(--negative)" : "var(--cta)"; }}
      >
        {(stage === "preparing" || stage === "submitting") ? (
          <Loader2 size={16} className="animate-spin" />
        ) : stage === "failed" ? (
          <AlertCircle size={16} />
        ) : (
          <Bot size={16} />
        )}
        {stage === "preparing" ? "Preparing..." :
          stage === "submitting" ? "Submitting..." :
            stage === "failed" ? "Retry Auto-Apply →" :
              "Auto-Apply Role →"}
      </button>

      {/* Live progress step */}
      {(stage === "preparing" || stage === "submitting") && pollData?.currentStep && (
        <p className="text-xs font-mono text-center" style={{ color: "var(--muted)" }}>
          ↳ {pollData.currentStep}
        </p>
      )}

      {/* NEEDS_USER_INPUT — CAPTCHA/OTP — surface live session link */}
      {isNeedsInput && liveUrl && (
        <a
          href={liveUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 text-xs font-mono px-3 py-2"
          style={{
            background: "var(--cta-light)", color: "var(--cta)",
            borderRadius: 6, border: "1px solid var(--cta)", textDecoration: "none",
          }}
        >
          <ExternalLink size={12} />
          Solve verification in browser →ther
        </a>
      )}

      {/* CV not ready */}
      {!hasTailoredCV && (
        <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
          Export your CV to unlock
        </p>
      )}

      {/* Error */}
      {stage === "failed" && error && (
        <p className="text-xs font-mono border-l-2 pl-3 py-1" style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}>
          {error}
        </p>
      )}

      {/* Review modal — shown when READY_FOR_REVIEW */}
      {stage === "reviewing" && applicationId && automationSessionId && (
        <ConfirmationModal
          applicationId={applicationId}
          automationSessionId={automationSessionId}
          screenshot={pollData?.screenshot ?? null}
          fieldSummary={pollData?.fieldSummary ?? []}
          warnings={pollData?.warnings ?? []}
          onConfirmed={handleConfirmed}
          onCancelled={handleCancelled}
        />
      )}
    </div>
  );
}
