"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Loader2 } from "lucide-react";

interface DeleteJobButtonProps {
  jobId: string;
  /** "icon" = just a trash icon (for cards), "full" = labelled button (for detail page) */
  variant?: "icon" | "full";
  /** After deletion, redirect here instead of just refreshing */
  redirectTo?: string;
}

export function DeleteJobButton({ jobId, variant = "icon", redirectTo }: DeleteJobButtonProps) {
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const router = useRouter();

  async function handleDelete(e: React.MouseEvent) {
    e.stopPropagation(); // don't bubble to card click
    if (!confirm) { setConfirm(true); return; }

    setDeleting(true);
    try {
      await fetch(`/api/jobs/${jobId}`, { method: "DELETE" });
      if (redirectTo) router.push(redirectTo);
      else router.refresh();
    } finally {
      setDeleting(false);
      setConfirm(false);
    }
  }

  function handleCancel(e: React.MouseEvent) {
    e.stopPropagation();
    setConfirm(false);
  }

  if (variant === "full") {
    return confirm ? (
      <div className="flex items-center gap-2">
        <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>Delete this job?</span>
        <button
          onClick={handleDelete}
          disabled={deleting}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border-2 transition-colors disabled:opacity-50"
          style={{ borderColor: "var(--negative)", color: "var(--negative)", background: "transparent" }}
        >
          {deleting ? <Loader2 size={11} className="animate-spin" /> : null}
          {deleting ? "Deleting…" : "Yes, delete"}
        </button>
        <button
          onClick={handleCancel}
          className="px-3 py-1.5 text-xs font-mono border-2 transition-colors"
          style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "var(--surface-2)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
        >
          Cancel
        </button>
      </div>
    ) : (
      <button
        onClick={handleDelete}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border-2 transition-colors"
        style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = "var(--negative)";
          e.currentTarget.style.color = "var(--negative)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = "var(--border)";
          e.currentTarget.style.color = "var(--muted)";
        }}
      >
        <Trash2 size={12} /> Delete job
      </button>
    );
  }

  // icon variant (card)
  return confirm ? (
    <div
      className="flex items-center gap-1"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        onClick={handleDelete}
        disabled={deleting}
        className="text-xs font-mono px-2 py-0.5 border transition-colors disabled:opacity-50"
        style={{ borderColor: "var(--negative)", color: "var(--negative)", background: "transparent" }}
      >
        {deleting ? <Loader2 size={10} className="animate-spin inline" /> : "Confirm"}
      </button>
      <button
        onClick={handleCancel}
        className="text-xs font-mono px-2 py-0.5 border transition-colors"
        style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
      >
        ✕
      </button>
    </div>
  ) : (
    <button
      onClick={handleDelete}
      className="p-1 transition-colors"
      style={{ color: "var(--muted)" }}
      title="Delete job"
      onMouseEnter={(e) => { e.currentTarget.style.color = "var(--negative)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted)"; }}
    >
      <Trash2 size={14} />
    </button>
  );
}
