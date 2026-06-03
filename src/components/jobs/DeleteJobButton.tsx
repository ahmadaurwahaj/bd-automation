"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Loader2, X, Check } from "lucide-react";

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
    e.stopPropagation();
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
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <button
          onClick={handleDelete}
          disabled={deleting}
          style={{
            display: "flex", alignItems: "center", gap: 6,
            padding: "8px 16px", borderRadius: 8, border: "none",
            background: "var(--negative)", color: "#FFFFFF",
            fontSize: 13, fontWeight: 600, cursor: "pointer",
            transition: "all 0.15s", opacity: deleting ? 0.6 : 1
          }}
        >
          {deleting ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
          {deleting ? "Deleting…" : "Confirm Delete"}
        </button>
        <button
          onClick={handleCancel}
          style={{
            padding: "8px 16px", borderRadius: 8, border: "1px solid var(--border)",
            background: "transparent", color: "var(--muted)",
            fontSize: 13, fontWeight: 500, cursor: "pointer",
            transition: "all 0.15s"
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "var(--bg-2)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
        >
          Cancel
        </button>
      </div>
    ) : (
      <button
        onClick={handleDelete}
        style={{
          width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
          padding: "10px 20px", borderRadius: 8, border: "1px solid var(--border)",
          background: "transparent", color: "var(--muted)",
          fontSize: 13, fontWeight: 500, cursor: "pointer",
          transition: "all 0.15s"
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = "var(--negative)";
          e.currentTarget.style.color = "var(--negative)";
          e.currentTarget.style.background = "var(--negative-bg)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = "var(--border)";
          e.currentTarget.style.color = "var(--muted)";
          e.currentTarget.style.background = "transparent";
        }}
      >
        <Trash2 size={14} />
        Delete Job Posting
      </button>
    );
  }

  // icon variant (card)
  return confirm ? (
    <div
      style={{ display: "flex", alignItems: "center", gap: 4 }}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        onClick={handleDelete}
        disabled={deleting}
        style={{
          background: "var(--negative)", color: "#FFFFFF", border: "none",
          borderRadius: 4, padding: "2px 6px", fontSize: 11, fontWeight: 600, cursor: "pointer"
        }}
      >
        {deleting ? <Loader2 size={10} className="animate-spin" /> : "Delete"}
      </button>
      <button
        onClick={handleCancel}
        style={{
          background: "transparent", color: "var(--muted)", border: "1px solid var(--border)",
          borderRadius: 4, padding: "2px 6px", fontSize: 11, cursor: "pointer"
        }}
      >
        <X size={10} />
      </button>
    </div>
  ) : (
    <button
      onClick={handleDelete}
      style={{
        background: "transparent", border: "none", color: "var(--muted)",
        padding: 4, borderRadius: 6, cursor: "pointer", transition: "all 0.15s"
      }}
      title="Delete job"
      onMouseEnter={(e) => { e.currentTarget.style.background = "var(--negative-bg)"; e.currentTarget.style.color = "var(--negative)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--muted)"; }}
    >
      <Trash2 size={14} />
    </button>
  );
}
