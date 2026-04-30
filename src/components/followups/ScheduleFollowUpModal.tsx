"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Bell, X, Loader2 } from "lucide-react";

interface ScheduleFollowUpModalProps {
  jobId: string;
  jobTitle: string;
}

export function ScheduleFollowUpModal({ jobId, jobTitle }: ScheduleFollowUpModalProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const router = useRouter();

  const [form, setForm] = useState({
    contactName: "",
    contactEmail: "",
    contactRole: "",
    dueDate: "",
    notes: "",
    type: "EMAIL",
  });

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") handleClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  function handleClose() {
    setOpen(false);
    setError(null);
    setDone(false);
    setForm({ contactName: "", contactEmail: "", contactRole: "", dueDate: "", notes: "", type: "EMAIL" });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.dueDate) { setError("Due date is required"); return; }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/jobs/${jobId}/followups`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error ?? "Failed to schedule");
      }
      setDone(true);
      router.refresh();
      setTimeout(handleClose, 1200);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  const inputStyle = {
    background: "var(--bg)",
    borderColor: "var(--border)",
    color: "var(--fg)",
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 px-4 py-2.5 text-sm font-mono border-2 transition-colors w-full"
        style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = "var(--accent)";
          e.currentTarget.style.color = "var(--accent)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = "var(--border)";
          e.currentTarget.style.color = "var(--muted)";
        }}
      >
        <Bell size={13} /> Schedule Follow-up
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-50"
            style={{ background: "rgba(5,42,30,0.45)" }}
            onClick={handleClose}
          />
          <div
            className="fixed z-50 border-2 flex flex-col"
            style={{
              background: "var(--surface)",
              borderColor: "var(--border-strong)",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: "min(520px, calc(100vw - 32px))",
              maxHeight: "calc(100vh - 64px)",
            }}
          >
            {/* Header */}
            <div className="flex items-start justify-between px-6 py-5 border-b-2 flex-shrink-0" style={{ borderColor: "var(--border)" }}>
              <div>
                <p className="text-xs font-mono uppercase tracking-widest mb-0.5" style={{ color: "var(--muted)" }}>Follow-up</p>
                <p className="text-lg font-semibold tracking-tight" style={{ color: "var(--fg)" }}>Schedule Follow-up</p>
                <p className="text-xs font-mono mt-0.5 truncate" style={{ color: "var(--muted)" }}>{jobTitle}</p>
              </div>
              <button onClick={handleClose} className="mt-0.5 p-1 transition-colors" style={{ color: "var(--muted)" }}
                onMouseEnter={(e) => { e.currentTarget.style.color = "var(--fg)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted)"; }}>
                <X size={16} />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
              <div className="px-6 py-5 space-y-4">

                {done && (
                  <div className="border-2 border-l-4 p-3 text-sm font-mono"
                    style={{ borderColor: "var(--border)", borderLeftColor: "var(--positive)", color: "var(--positive)" }}>
                    Follow-up scheduled ✓
                  </div>
                )}

                {/* Due date */}
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
                    Due Date <span style={{ color: "var(--negative)" }}>*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={form.dueDate}
                    onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
                    className="w-full border-2 px-3 py-2.5 text-sm outline-none font-mono transition-colors"
                    style={inputStyle}
                    onFocus={(e) => { e.target.style.borderColor = "var(--accent)"; }}
                    onBlur={(e) => { e.target.style.borderColor = "var(--border)"; }}
                  />
                </div>

                {/* Contact info */}
                <div className="border-t-2 pt-4" style={{ borderColor: "var(--border)" }}>
                  <p className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: "var(--muted)" }}>Contact (optional)</p>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wider mb-1.5" style={{ color: "var(--muted)" }}>Name</label>
                      <input
                        type="text"
                        value={form.contactName}
                        onChange={(e) => setForm((f) => ({ ...f, contactName: e.target.value }))}
                        placeholder="e.g. Sarah Mueller"
                        className="w-full border-2 px-3 py-2.5 text-sm outline-none font-mono transition-colors"
                        style={inputStyle}
                        onFocus={(e) => { e.target.style.borderColor = "var(--accent)"; }}
                        onBlur={(e) => { e.target.style.borderColor = "var(--border)"; }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-mono uppercase tracking-wider mb-1.5" style={{ color: "var(--muted)" }}>Email</label>
                        <input
                          type="email"
                          value={form.contactEmail}
                          onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))}
                          placeholder="sarah@acme.com"
                          className="w-full border-2 px-3 py-2.5 text-sm outline-none font-mono transition-colors"
                          style={inputStyle}
                          onFocus={(e) => { e.target.style.borderColor = "var(--accent)"; }}
                          onBlur={(e) => { e.target.style.borderColor = "var(--border)"; }}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono uppercase tracking-wider mb-1.5" style={{ color: "var(--muted)" }}>Role</label>
                        <input
                          type="text"
                          value={form.contactRole}
                          onChange={(e) => setForm((f) => ({ ...f, contactRole: e.target.value }))}
                          placeholder="HR Manager"
                          className="w-full border-2 px-3 py-2.5 text-sm outline-none font-mono transition-colors"
                          style={inputStyle}
                          onFocus={(e) => { e.target.style.borderColor = "var(--accent)"; }}
                          onBlur={(e) => { e.target.style.borderColor = "var(--border)"; }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>Notes</label>
                  <textarea
                    rows={3}
                    value={form.notes}
                    onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                    placeholder="What to follow up on, context, tone..."
                    className="w-full border-2 px-3 py-2.5 text-sm outline-none font-mono transition-colors resize-none"
                    style={inputStyle}
                    onFocus={(e) => { e.target.style.borderColor = "var(--accent)"; }}
                    onBlur={(e) => { e.target.style.borderColor = "var(--border)"; }}
                  />
                </div>

                {error && (
                  <p className="text-xs font-mono border-l-2 pl-3 py-1"
                    style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}>
                    {error}
                  </p>
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center gap-3 px-6 py-4 border-t-2 flex-shrink-0"
                style={{ borderColor: "var(--border)", background: "var(--bg-2)" }}>
                <button
                  type="submit"
                  disabled={saving || done}
                  className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50"
                  style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
                  onMouseEnter={(e) => { if (!saving) e.currentTarget.style.background = "var(--accent-hover)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "var(--accent)"; }}
                >
                  {saving && <Loader2 size={13} className="animate-spin" />}
                  {saving ? "Scheduling…" : "Schedule →"}
                </button>
                <button type="button" onClick={handleClose}
                  className="px-5 py-2.5 text-sm font-mono border-2 transition-colors"
                  style={{ borderColor: "var(--border)", color: "var(--fg)", background: "transparent" }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "var(--surface-2)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </>
      )}
    </>
  );
}
