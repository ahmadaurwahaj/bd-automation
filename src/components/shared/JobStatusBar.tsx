"use client";

import { useEffect, useState, useCallback } from "react";
import { X, ChevronUp, ChevronDown, Loader2 } from "lucide-react";

interface ActiveJob {
  id: string;
  type: string;
  input?: string | null;
  createdAt: string;
}

function estimateLabel(type: string) {
  const labels: Record<string, string> = {
    evaluate: "Evaluating offer",
    scan: "Scanning portals",
    batch: "Batch processing",
    "interview-prep": "Preparing interview intel",
    pdf: "Generating CV",
    pipeline: "Processing pipeline",
  };
  return labels[type] ?? "Running";
}

export function JobStatusBar({ userId }: { userId: string }) {
  const [job, setJob] = useState<ActiveJob | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  // userId is used implicitly via the auth cookie — kept for future direct use
  void userId;

  const poll = useCallback(async () => {
    try {
      const res = await fetch("/api/jobs/active");
      if (res.ok) {
        const data = await res.json();
        setJob(data);
      }
    } catch {
      // silently ignore
    }
  }, []);

  useEffect(() => {
    poll();
    const interval = setInterval(poll, 3000);
    return () => clearInterval(interval);
  }, [poll]);

  const cancel = async () => {
    if (!job) return;
    setCancelling(true);
    try {
      await fetch("/api/jobs/active", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: job.id }),
      });
      setJob(null);
    } finally {
      setCancelling(false);
    }
  };

  if (!job) return null;

  const label = estimateLabel(job.type);
  const inputPreview = job.input ? job.input.slice(0, 60) + (job.input.length > 60 ? "…" : "") : "";

  return (
    <div
      className="border-t-2 flex-shrink-0"
      style={{ background: "var(--fg)", borderColor: "var(--accent)" }}
    >
      {/* Main bar */}
      <div className="flex items-center gap-3 px-4 py-2.5">
        <Loader2
          size={14}
          className="animate-spin flex-shrink-0"
          style={{ color: "var(--accent)" }}
        />
        <div className="flex-1 min-w-0">
          <span className="text-sm font-mono" style={{ color: "var(--accent)" }}>
            {label}
          </span>
          {inputPreview && (
            <span className="text-xs ml-2" style={{ color: "var(--bg-2)" }}>
              {inputPreview}
            </span>
          )}
        </div>

        {/* Pulsing bar */}
        <div className="w-32 h-1 flex-shrink-0" style={{ background: "rgba(0,201,160,0.2)" }}>
          <div
            className="h-full"
            style={{
              background: "var(--accent)",
              width: "60%",
              animation: "pulse-bar 1.5s ease-in-out infinite",
            }}
          />
        </div>

        <button
          onClick={() => setExpanded((v) => !v)}
          className="p-1 transition-colors"
          style={{ color: "var(--bg-2)" }}
          title={expanded ? "Collapse" : "Expand output"}
        >
          {expanded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </button>

        <button
          onClick={cancel}
          disabled={cancelling}
          className="p-1 transition-colors disabled:opacity-50"
          style={{ color: "var(--bg-2)" }}
          title="Cancel job"
        >
          <X size={14} />
        </button>
      </div>

      {/* Expandable output panel */}
      {expanded && (
        <div
          className="px-4 py-3 border-t font-mono text-xs max-h-48 overflow-y-auto"
          style={{
            borderColor: "rgba(0,201,160,0.3)",
            color: "var(--bg-2)",
            background: "rgba(0,0,0,0.2)",
          }}
        >
          <p style={{ color: "var(--accent)" }}>
            ▶ {label}
            {inputPreview ? `: ${inputPreview}` : ""}
          </p>
          <p className="mt-1 opacity-60">Streaming output will appear here in Phase 5...</p>
        </div>
      )}

      <style>{`
        @keyframes pulse-bar {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
      `}</style>
    </div>
  );
}
