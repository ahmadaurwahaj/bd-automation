"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Calendar, Mail, User, ChevronDown, ChevronUp, Loader2, Trash2, ExternalLink } from "lucide-react";

interface FollowUpCardProps {
  id: string;
  jobId: string;
  jobTitle: string;
  jobCompany: string;
  contactName: string | null;
  contactEmail: string | null;
  contactRole: string | null;
  dueDate: string;
  notes: string | null;
  attempt: number;
  isOverdue: boolean;
}

export function FollowUpCard({
  id, jobId, jobTitle, jobCompany, contactName, contactEmail, contactRole,
  dueDate, notes, attempt, isOverdue,
}: FollowUpCardProps) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [markForm, setMarkForm] = useState({ nextDueDate: "", notes: "" });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const due = new Date(dueDate);
  const dueFmt = due.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  async function handleMarkSent() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/followups/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "SENT",
          nextDueDate: markForm.nextDueDate || undefined,
          notes: markForm.notes || undefined,
        }),
      });
      if (!res.ok) throw new Error("Failed to update");
      router.refresh();
    } catch {
      setError("Could not mark as sent");
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await fetch(`/api/followups/${id}`, { method: "DELETE" });
      router.refresh();
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  return (
    <div style={{
      background: "var(--surface)",
      border: `1px solid ${isOverdue ? "var(--negative)" : "var(--border)"}`,
      borderRadius: 12,
      boxShadow: "var(--shadow-sm)",
      overflow: "hidden",
    }}>
      {/* Overdue left accent */}
      {isOverdue && (
        <div style={{ height: 3, background: "var(--negative)" }} />
      )}

      {/* Main row */}
      <div style={{ padding: "20px 22px" }}>
        <div className="flex items-start gap-4">
          <div className="flex-1 min-w-0">
            {/* Job */}
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <Link
                href={`/jobs/${jobId}`}
                onClick={(e) => e.stopPropagation()}
                style={{ fontSize: 15, fontWeight: 600, color: "var(--fg)", textDecoration: "none", transition: "color 0.15s" }}
                onMouseEnter={(e) => (e.currentTarget.style.color = "var(--accent)")}
                onMouseLeave={(e) => (e.currentTarget.style.color = "var(--fg)")}
              >
                {jobTitle}
              </Link>
              {isOverdue && (
                <span style={{
                  fontSize: 11, fontWeight: 700, padding: "2px 7px", borderRadius: 5,
                  background: "var(--negative-bg)", color: "var(--negative)",
                }}>
                  Overdue
                </span>
              )}
              {attempt > 1 && (
                <span style={{
                  fontSize: 11, fontWeight: 500, padding: "2px 7px", borderRadius: 5,
                  background: "rgba(24,20,14,0.05)", color: "var(--muted)",
                }}>
                  Attempt {attempt}
                </span>
              )}
            </div>
            <p style={{ fontSize: 13, fontWeight: 600, color: "var(--accent)", marginBottom: 10 }}>{jobCompany}</p>

            {/* Meta */}
            <div className="flex flex-wrap gap-4">
              <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: "var(--muted)" }}>
                <Calendar size={11} />{dueFmt}
              </span>
              {contactName && (
                <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: "var(--muted)" }}>
                  <User size={11} /> {contactName}
                  {contactRole && <span style={{ color: "var(--muted)" }}>· {contactRole}</span>}
                </span>
              )}
              {contactEmail && (
                <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: "var(--muted)" }}>
                  <Mail size={11} /> {contactEmail}
                </span>
              )}
            </div>

            {notes && !expanded && (
              <p style={{ fontSize: 12, color: "var(--muted)", marginTop: 8, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "80%" }}>
                {notes}
              </p>
            )}
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <Link
              href={`/followups/${id}`}
              onClick={(e) => e.stopPropagation()}
              style={{
                fontSize: 12, fontWeight: 500, padding: "5px 10px",
                borderRadius: 6, border: "1px solid var(--border)",
                color: "var(--muted)", textDecoration: "none", transition: "all 0.15s",
                display: "flex", alignItems: "center", gap: 4,
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = "rgba(27,74,92,0.3)"; e.currentTarget.style.color = "var(--accent)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
            >
              History <ExternalLink size={10} />
            </Link>
            <button
              onClick={() => setExpanded((v) => !v)}
              style={{
                display: "flex", alignItems: "center", gap: 5,
                padding: "5px 12px", borderRadius: 6, border: "1px solid var(--accent)",
                color: "var(--accent)", background: "var(--accent-light)",
                fontSize: 12, fontWeight: 600, cursor: "pointer", transition: "all 0.15s",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "var(--surface-2)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "var(--accent-light)")}
            >
              Mark Sent {expanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mark-sent expand */}
      {expanded && (
        <div style={{
          borderTop: "1px solid var(--border)",
          padding: "20px 22px",
          background: "var(--bg)",
          display: "flex", flexDirection: "column", gap: 14,
        }}>
          <p style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
            Mark as sent
          </p>

          <div>
            <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>
              Schedule next follow-up (optional)
            </label>
            <input
              type="date"
              value={markForm.nextDueDate}
              onChange={(e) => setMarkForm((f) => ({ ...f, nextDueDate: e.target.value }))}
              style={{
                width: "100%", border: "1px solid var(--border)", borderRadius: 8,
                padding: "8px 12px", fontSize: 13, outline: "none",
                background: "var(--surface)", color: "var(--fg)", transition: "border-color 0.15s",
              }}
              onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
              onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>
              Notes
            </label>
            <textarea
              rows={2}
              value={markForm.notes}
              onChange={(e) => setMarkForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="What was discussed, outcome..."
              style={{
                width: "100%", border: "1px solid var(--border)", borderRadius: 8,
                padding: "8px 12px", fontSize: 13, outline: "none",
                background: "var(--surface)", color: "var(--fg)", transition: "border-color 0.15s",
                resize: "none",
              }}
              onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
              onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
            />
          </div>

          {error && (
            <div style={{
              fontSize: 12, padding: "8px 12px", borderRadius: 6,
              background: "var(--negative-bg)", color: "var(--negative)",
              borderLeft: "3px solid var(--negative)",
            }}>
              {error}
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              onClick={handleMarkSent}
              disabled={saving}
              style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "8px 16px", borderRadius: 8, border: "none",
                background: "var(--positive)", color: "white",
                fontSize: 13, fontWeight: 600, cursor: saving ? "not-allowed" : "pointer",
                opacity: saving ? 0.6 : 1, transition: "opacity 0.15s",
              }}
            >
              {saving && <Loader2 size={12} className="animate-spin" />}
              {markForm.nextDueDate ? "Mark Sent + Schedule Next →" : "Mark Sent →"}
            </button>
            <button
              onClick={() => setExpanded(false)}
              style={{
                padding: "8px 14px", borderRadius: 8,
                border: "1px solid var(--border)", color: "var(--muted)",
                background: "transparent", fontSize: 13, cursor: "pointer",
              }}
            >
              Cancel
            </button>
            {/* Delete */}
            <div style={{ marginLeft: "auto" }}>
              {confirmDelete ? (
                <div className="flex items-center gap-2">
                  <span style={{ fontSize: 12, color: "var(--muted)" }}>Delete?</span>
                  <button
                    onClick={handleDelete}
                    disabled={deleting}
                    style={{
                      fontSize: 12, padding: "4px 10px", borderRadius: 5,
                      border: "1px solid var(--negative)", color: "var(--negative)",
                      background: "transparent", cursor: "pointer",
                    }}
                  >
                    {deleting ? <Loader2 size={10} className="animate-spin inline" /> : "Yes"}
                  </button>
                  <button
                    onClick={() => setConfirmDelete(false)}
                    style={{
                      fontSize: 12, padding: "4px 8px", borderRadius: 5,
                      border: "1px solid var(--border)", color: "var(--muted)",
                      background: "transparent", cursor: "pointer",
                    }}
                  >✕</button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmDelete(true)}
                  style={{ color: "var(--muted)", background: "none", border: "none", cursor: "pointer", padding: 4, transition: "color 0.15s" }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = "var(--negative)")}
                  onMouseLeave={(e) => (e.currentTarget.style.color = "var(--muted)")}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
