"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ChevronDown } from "lucide-react";

const ALL_STATUSES = [
  { value: "NOT_APPLIED",          label: "Not Applied" },
  { value: "CV_READY",             label: "CV Ready" },
  { value: "APPLIED",              label: "Applied" },
  { value: "INTERVIEW",            label: "Interview" },
  { value: "OFFER",                label: "Offer Received" },
  { value: "REJECTED",             label: "Rejected" },
  { value: "WITHDRAWN",            label: "Withdrawn" },
] as const;

type StatusValue = (typeof ALL_STATUSES)[number]["value"];

const statusColor: Record<StatusValue, string> = {
  NOT_APPLIED:  "var(--muted)",
  CV_READY:     "var(--accent)",
  APPLIED:      "var(--positive)",
  INTERVIEW:    "var(--positive)",
  OFFER:        "var(--positive)",
  REJECTED:     "var(--negative)",
  WITHDRAWN:    "var(--muted)",
};

interface StatusUpdaterProps {
  jobId: string;
  currentStatus: string;
}

export function StatusUpdater({ jobId, currentStatus }: StatusUpdaterProps) {
  const [status, setStatus] = useState(currentStatus);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const router = useRouter();

  const currentEntry = ALL_STATUSES.find((s) => s.value === status);
  const color = statusColor[status as StatusValue] ?? "var(--muted)";

  async function changeStatus(newStatus: StatusValue) {
    if (newStatus === status) { setOpen(false); return; }
    setSaving(true);
    setError(null);
    setOpen(false);

    try {
      const res = await fetch(`/api/jobs/${jobId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Update failed");
      }
      setStatus(newStatus);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-1">
      <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>
        Status
      </label>

      <div className="relative">
        <button
          onClick={() => setOpen((v) => !v)}
          disabled={saving}
          style={{
            width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8,
            border: "1px solid var(--border)", borderRadius: 8,
            padding: "9px 14px", fontSize: 13.5, outline: "none",
            background: "var(--surface)", color: color,
            transition: "all 0.15s", boxShadow: "var(--shadow-sm)",
            fontFamily: "Plus Jakarta Sans, sans-serif", fontWeight: 600, cursor: "pointer",
            opacity: saving ? 0.5 : 1
          }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = color; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {saving && <Loader2 size={13} className="animate-spin" />}
            {currentEntry?.label ?? status}
          </span>
          <ChevronDown size={14} style={{ flexShrink: 0, color: "var(--muted)" }} />
        </button>

        {open && (
          <>
            {/* Click-away backdrop */}
            <div
              className="fixed inset-0 z-10"
              onClick={() => setOpen(false)}
            />
            <div
              className="absolute top-full left-0 right-0 z-20"
              style={{
                marginTop: 6, background: "var(--surface)",
                border: "1px solid var(--border)", borderRadius: 8,
                boxShadow: "var(--shadow)", overflow: "hidden"
              }}
            >
              {ALL_STATUSES.map((s) => (
                <button
                  key={s.value}
                  onClick={() => changeStatus(s.value)}
                  style={{
                    width: "100%", display: "flex", alignItems: "center", gap: 8,
                    padding: "10px 14px", fontSize: 13, textAlign: "left",
                    color: statusColor[s.value], border: "none", cursor: "pointer",
                    background: s.value === status ? "var(--surface-2)" : "transparent",
                    fontFamily: "Plus Jakarta Sans, sans-serif", fontWeight: 500,
                    transition: "all 0.15s"
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "var(--surface-2)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = s.value === status ? "var(--surface-2)" : "transparent"; }}
                >
                  <span style={{ width: 14, display: "flex", justifyContent: "center" }}>
                    {s.value === status && "✓"}
                  </span>
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {error && (
        <p
          className="text-xs font-mono border-l-2 pl-2 py-0.5"
          style={{ color: "var(--negative)", borderColor: "var(--negative)" }}
        >
          {error}
        </p>
      )}
    </div>
  );
}
