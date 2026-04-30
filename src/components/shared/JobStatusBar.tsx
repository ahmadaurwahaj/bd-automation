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
    evaluate: "Evaluating job",
    "craft-cv": "Crafting CV",
    "cover-letter": "Writing cover letter",
    search: "Searching jobs",
    apply: "Applying to job",
  };
  return labels[type] ?? "Running";
}

export function JobStatusBar({ userId }: { userId: string }) {
  const [job, setJob] = useState<ActiveJob | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [cancelling, setCancelling] = useState(false);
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
    <div style={{
      borderTop: "1px solid var(--border)",
      flexShrink: 0,
      background: "var(--fg)",
    }}>
      {/* Main bar */}
      <div className="flex items-center gap-3 px-4 py-2.5">
        <Loader2 size={14} className="animate-spin flex-shrink-0" style={{ color: "var(--accent-light)" }} />
        <div className="flex-1 min-w-0">
          <span style={{ fontSize: 13, fontWeight: 500, color: "var(--accent-light)" }}>
            {label}
          </span>
          {inputPreview && (
            <span style={{ fontSize: 12, marginLeft: 8, color: "rgba(235,243,246,0.6)" }}>
              {inputPreview}
            </span>
          )}
        </div>

        {/* Pulsing bar */}
        <div style={{ width: 128, height: 3, flexShrink: 0, background: "rgba(235,243,246,0.15)", borderRadius: 4 }}>
          <div
            style={{
              height: "100%", background: "var(--accent-light)",
              width: "60%", borderRadius: 4,
              animation: "pulse-bar 1.5s ease-in-out infinite",
            }}
          />
        </div>

        <button
          onClick={() => setExpanded((v) => !v)}
          style={{ color: "rgba(235,243,246,0.6)", background: "none", border: "none", cursor: "pointer", padding: 4 }}
          title={expanded ? "Collapse" : "Expand output"}
        >
          {expanded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </button>

        <button
          onClick={cancel}
          disabled={cancelling}
          style={{ color: "rgba(235,243,246,0.6)", background: "none", border: "none", cursor: "pointer", padding: 4, opacity: cancelling ? 0.5 : 1 }}
          title="Cancel job"
        >
          <X size={14} />
        </button>
      </div>

      {/* Expandable panel */}
      {expanded && (
        <div style={{
          padding: "12px 16px",
          borderTop: "1px solid rgba(235,243,246,0.1)",
          fontFamily: "var(--font-jetbrains-mono)",
          fontSize: 12,
          maxHeight: 192, overflowY: "auto",
          color: "rgba(235,243,246,0.7)",
          background: "rgba(0,0,0,0.2)",
        }}>
          <p style={{ color: "var(--accent-light)" }}>
            ▶ {label}{inputPreview ? `: ${inputPreview}` : ""}
          </p>
          <p style={{ marginTop: 4, opacity: 0.6 }}>Streaming output will appear here in Phase 5...</p>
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
