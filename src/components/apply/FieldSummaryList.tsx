"use client";

import { CheckCircle, AlertCircle, XCircle } from "lucide-react";

type FieldStatus = "filled" | "warning" | "skipped";

interface FieldEntry {
  label: string;
  value: string;
  status: FieldStatus;
}

interface FieldSummaryListProps {
  fields: FieldEntry[];
}

const statusConfig: Record<FieldStatus, { icon: typeof CheckCircle; color: string; label: string }> = {
  filled:  { icon: CheckCircle, color: "var(--positive)",  label: "Filled" },
  warning: { icon: AlertCircle, color: "var(--accent)",    label: "Warning" },
  skipped: { icon: XCircle,     color: "var(--muted)",     label: "Skipped" },
};

export function FieldSummaryList({ fields }: FieldSummaryListProps) {
  return (
    <div className="space-y-1.5">
      {fields.map((field, i) => {
        const { icon: Icon, color } = statusConfig[field.status];
        return (
          <div
            key={i}
            className="flex items-start gap-3 px-3 py-2 border-2"
            style={{
              background: "var(--surface)",
              borderColor: field.status === "warning" ? "var(--accent)" : "var(--border)",
            }}
          >
            <Icon size={13} style={{ color, flexShrink: 0, marginTop: 1 }} />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-mono font-semibold" style={{ color: "var(--fg)" }}>
                {field.label}
              </p>
              <p className="text-xs font-mono truncate mt-0.5" style={{ color: "var(--muted)" }}>
                {field.value}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
