"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { CustomDropdown } from "@/components/shared/CustomDropdown";

const ALL_STATUSES = [
  { value: "NOT_APPLIED",          label: "Not Applied" },
  { value: "CV_READY",             label: "CV Ready" },
  { value: "APPLIED",              label: "Applied" },
  { value: "INTERVIEW",            label: "Interview" },
  { value: "OFFER",                label: "Offer Received" },
  { value: "REJECTED",             label: "Rejected" },
  { value: "WITHDRAWN",            label: "Withdrawn" },
] as const;

interface StatusUpdaterProps {
  jobId: string;
  currentStatus: string;
}

export function StatusUpdater({ jobId, currentStatus }: StatusUpdaterProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function changeStatus(newStatus: string) {
    if (newStatus === currentStatus) return;
    setSaving(true);
    setError(null);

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
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-1">
      <CustomDropdown
        label="Application Status"
        options={ALL_STATUSES as any}
        value={currentStatus}
        onChange={changeStatus}
        width="100%"
      />
      
      {saving && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--accent)", marginTop: 4 }}>
          <Loader2 size={12} className="animate-spin" />
          <span>Updating status...</span>
        </div>
      )}

      {error && (
        <p style={{ fontSize: 11, color: "var(--negative)", marginTop: 4, paddingLeft: 8, borderLeft: "2px solid var(--negative)" }}>
          {error}
        </p>
      )}
    </div>
  );
}
