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
      <p className="text-xs font-mono uppercase tracking-widest mb-2" style={{ color: "var(--muted)" }}>
        Status
      </p>

      <div className="relative">
        <button
          onClick={() => setOpen((v) => !v)}
          disabled={saving}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 border-2 text-sm font-mono transition-colors disabled:opacity-50"
          style={{ borderColor: color, color, background: "var(--surface)" }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "var(--surface-2)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "var(--surface)"; }}
        >
          <span className="flex items-center gap-2">
            {saving && <Loader2 size={12} className="animate-spin" />}
            {currentEntry?.label ?? status}
          </span>
          <ChevronDown size={13} style={{ flexShrink: 0 }} />
        </button>

        {open && (
          <>
            {/* Click-away backdrop */}
            <div
              className="fixed inset-0 z-10"
              onClick={() => setOpen(false)}
            />
            <div
              className="absolute top-full left-0 right-0 mt-0.5 border-2 z-20"
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}
            >
              {ALL_STATUSES.map((s) => (
                <button
                  key={s.value}
                  onClick={() => changeStatus(s.value)}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm font-mono text-left transition-colors"
                  style={{
                    color: statusColor[s.value],
                    background: s.value === status ? "var(--surface-2)" : "transparent",
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "var(--surface-2)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = s.value === status ? "var(--surface-2)" : "transparent"; }}
                >
                  {s.value === status && <span className="text-xs">✓</span>}
                  <span className={s.value !== status ? "ml-4" : ""}>{s.label}</span>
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
