"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Calendar, Mail, User, Briefcase, ChevronDown, ChevronUp, Loader2, Trash2, ExternalLink } from "lucide-react";

interface FollowUpCardProps {
  id: string;
  jobId: string;
  jobTitle: string;
  jobCompany: string;
  contactName: string | null;
  contactEmail: string | null;
  contactRole: string | null;
  dueDate: string;          // ISO string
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
    <div className="border-2" style={{ background: "var(--surface)", borderColor: isOverdue ? "var(--negative)" : "var(--border)" }}>
      {/* Main row */}
      <div className="p-5">
        <div className="flex items-start gap-4">
          <div className="flex-1 min-w-0">
            {/* Job */}
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <Link
                href={`/jobs/${jobId}`}
                onClick={(e) => e.stopPropagation()}
                className="text-base font-semibold tracking-tight transition-colors"
                style={{ color: "var(--fg)" }}
                onMouseEnter={(e) => { e.currentTarget.style.color = "var(--accent)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = "var(--fg)"; }}
              >
                {jobTitle}
              </Link>
              {isOverdue && (
                <span className="text-xs font-mono px-1.5 py-0.5 border"
                  style={{ color: "var(--negative)", borderColor: "var(--negative)" }}>
                  Overdue
                </span>
              )}
              {attempt > 1 && (
                <span className="text-xs font-mono px-1.5 py-0.5 border"
                  style={{ color: "var(--muted)", borderColor: "var(--border)" }}>
                  Attempt {attempt}
                </span>
              )}
            </div>
            <p className="text-sm font-semibold mb-2" style={{ color: "var(--accent)" }}>{jobCompany}</p>

            {/* Meta */}
            <div className="flex flex-wrap gap-4">
              <span className="flex items-center gap-1.5 text-xs font-mono" style={{ color: "var(--muted)" }}>
                <Calendar size={11} />
                {dueFmt}
              </span>
              {contactName && (
                <span className="flex items-center gap-1.5 text-xs font-mono" style={{ color: "var(--muted)" }}>
                  <User size={11} /> {contactName}
                  {contactRole && <span style={{ color: "var(--border-strong)" }}>·</span>}
                  {contactRole && <span>{contactRole}</span>}
                </span>
              )}
              {contactEmail && (
                <span className="flex items-center gap-1.5 text-xs font-mono" style={{ color: "var(--muted)" }}>
                  <Mail size={11} /> {contactEmail}
                </span>
              )}
            </div>

            {notes && !expanded && (
              <p className="text-xs font-mono mt-2 line-clamp-1" style={{ color: "var(--muted)" }}>{notes}</p>
            )}
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <Link
              href={`/followups/${id}`}
              onClick={(e) => e.stopPropagation()}
              className="text-xs font-mono px-2 py-1 border-2 transition-colors"
              style={{ borderColor: "var(--border)", color: "var(--muted)" }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--accent)"; e.currentTarget.style.color = "var(--accent)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
            >
              History <ExternalLink size={10} className="inline ml-0.5" />
            </Link>
            <button
              onClick={() => setExpanded((v) => !v)}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border-2 transition-colors"
              style={{ borderColor: "var(--accent)", color: "var(--accent)", background: "transparent" }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "var(--surface-2)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
            >
              Mark Sent {expanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mark-sent expand */}
      {expanded && (
        <div className="border-t-2 px-5 py-4 space-y-3" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
          <p className="text-xs font-mono uppercase tracking-widest" style={{ color: "var(--muted)" }}>Mark as sent</p>

          <div>
            <label className="block text-xs font-mono uppercase tracking-wider mb-1.5" style={{ color: "var(--muted)" }}>
              Schedule next follow-up (optional)
            </label>
            <input
              type="date"
              value={markForm.nextDueDate}
              onChange={(e) => setMarkForm((f) => ({ ...f, nextDueDate: e.target.value }))}
              className="w-full border-2 px-3 py-2 text-sm outline-none font-mono transition-colors"
              style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--fg)" }}
              onFocus={(e) => { e.target.style.borderColor = "var(--accent)"; }}
              onBlur={(e) => { e.target.style.borderColor = "var(--border)"; }}
            />
          </div>

          <div>
            <label className="block text-xs font-mono uppercase tracking-wider mb-1.5" style={{ color: "var(--muted)" }}>Notes</label>
            <textarea
              rows={2}
              value={markForm.notes}
              onChange={(e) => setMarkForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="What was discussed, outcome..."
              className="w-full border-2 px-3 py-2 text-sm outline-none font-mono transition-colors resize-none"
              style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--fg)" }}
              onFocus={(e) => { e.target.style.borderColor = "var(--accent)"; }}
              onBlur={(e) => { e.target.style.borderColor = "var(--border)"; }}
            />
          </div>

          {error && (
            <p className="text-xs font-mono border-l-2 pl-2 py-0.5"
              style={{ color: "var(--negative)", borderColor: "var(--negative)" }}>{error}</p>
          )}

          <div className="flex items-center gap-3">
            <button
              onClick={handleMarkSent}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50"
              style={{ background: "var(--positive)", color: "var(--accent-fg)" }}
              onMouseEnter={(e) => { if (!saving) e.currentTarget.style.opacity = "0.85"; }}
              onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
            >
              {saving && <Loader2 size={12} className="animate-spin" />}
              {markForm.nextDueDate ? "Mark Sent + Schedule Next →" : "Mark Sent →"}
            </button>
            <button onClick={() => setExpanded(false)}
              className="px-4 py-2 text-sm font-mono border-2 transition-colors"
              style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "var(--surface-2)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
              Cancel
            </button>
            {/* Delete */}
            <div className="ml-auto">
              {confirmDelete ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>Delete?</span>
                  <button onClick={handleDelete} disabled={deleting}
                    className="text-xs font-mono px-2 py-1 border transition-colors"
                    style={{ borderColor: "var(--negative)", color: "var(--negative)" }}>
                    {deleting ? <Loader2 size={10} className="animate-spin inline" /> : "Yes"}
                  </button>
                  <button onClick={() => setConfirmDelete(false)}
                    className="text-xs font-mono px-2 py-1 border transition-colors"
                    style={{ borderColor: "var(--border)", color: "var(--muted)" }}>✕</button>
                </div>
              ) : (
                <button onClick={() => setConfirmDelete(true)}
                  className="flex items-center gap-1 text-xs font-mono transition-colors p-1"
                  style={{ color: "var(--muted)" }}
                  onMouseEnter={(e) => { e.currentTarget.style.color = "var(--negative)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted)"; }}>
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
