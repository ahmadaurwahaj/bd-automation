import { auth } from "@/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock, Mail, User, Calendar, FileText } from "lucide-react";

export default async function FollowUpDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { id } = await params;

  // Fetch the follow-up to get its jobId
  const pivot = await prisma.followUp.findUnique({
    where: { id, userId: session.user.id },
    include: { job: true },
  });
  if (!pivot) notFound();

  // Fetch all follow-ups for this job (full history)
  const history = await prisma.followUp.findMany({
    where: { jobId: pivot.jobId, userId: session.user.id },
    orderBy: { createdAt: "asc" },
  });

  const job = pivot.job;
  const now = new Date();

  function statusLabel(status: string) {
    const map: Record<string, string> = {
      PENDING: "Pending", SENT: "Sent", SKIPPED: "Skipped", BOUNCED: "Bounced",
    };
    return map[status] ?? status;
  }

  function statusColor(status: string) {
    const map: Record<string, string> = {
      PENDING: "var(--accent)",
      SENT: "var(--positive)",
      SKIPPED: "var(--muted)",
      BOUNCED: "var(--negative)",
    };
    return map[status] ?? "var(--muted)";
  }

  return (
    <div className="p-4 lg:p-8 max-w-3xl">
      {/* Back */}
      <Link
        href="/followups"
        className="inline-flex items-center gap-1.5 text-xs font-mono mb-6 transition-colors"
        style={{ color: "var(--muted)" }}
      >
        <ArrowLeft size={12} /> Back to Follow-ups
      </Link>

      {/* Job card */}
      <div className="border-2 p-5 mb-8" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
          {job.source}{job.companyType ? ` · ${job.companyType}` : ""}
        </p>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{job.title}</h1>
            <p className="text-base font-semibold mt-0.5" style={{ color: "var(--accent)" }}>{job.company}</p>
          </div>
          <Link
            href={`/jobs/${job.id}`}
            className="flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 border-2 flex-shrink-0 transition-colors"
            style={{ borderColor: "var(--border)", color: "var(--muted)" }}
            onMouseEnter={undefined}
          >
            <FileText size={11} /> View Job
          </Link>
        </div>
      </div>

      {/* History header */}
      <div className="mb-5">
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>History</p>
        <h2 className="text-lg font-semibold tracking-tight">Follow-up Timeline</h2>
      </div>

      {/* Timeline */}
      <div className="relative">
        {/* Vertical line */}
        <div
          className="absolute left-[19px] top-0 bottom-0 w-[2px]"
          style={{ background: "var(--border)" }}
        />

        <div className="space-y-4">
          {history.map((f, i) => {
            const isCurrent = f.id === id;
            const isPending = f.status === "PENDING";
            const isOverdue = isPending && f.dueDate < now;
            const dotColor = f.status === "SENT"
              ? "var(--positive)"
              : isOverdue ? "var(--negative)"
              : "var(--accent)";

            return (
              <div key={f.id} className="flex gap-5">
                {/* Dot */}
                <div className="flex-shrink-0 flex flex-col items-center" style={{ width: 40 }}>
                  <div
                    className="w-5 h-5 border-2 flex items-center justify-center z-10"
                    style={{
                      background: f.status === "SENT" ? dotColor : "var(--surface)",
                      borderColor: dotColor,
                    }}
                  >
                    {f.status === "SENT"
                      ? <CheckCircle2 size={11} style={{ color: "var(--accent-fg)" }} />
                      : <Clock size={10} style={{ color: dotColor }} />
                    }
                  </div>
                </div>

                {/* Card */}
                <div
                  className="flex-1 border-2 p-4 mb-1"
                  style={{
                    background: isCurrent ? "var(--surface-2)" : "var(--surface)",
                    borderColor: isCurrent ? "var(--accent)" : isOverdue ? "var(--negative)" : "var(--border)",
                  }}
                >
                  {/* Top row */}
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span
                      className="text-xs font-mono px-1.5 py-0.5 border"
                      style={{ color: statusColor(f.status), borderColor: statusColor(f.status) }}
                    >
                      {statusLabel(f.status)}
                    </span>
                    {isCurrent && (
                      <span className="text-xs font-mono px-1.5 py-0.5 border"
                        style={{ color: "var(--accent)", borderColor: "var(--accent)" }}>
                        Current
                      </span>
                    )}
                    {isOverdue && (
                      <span className="text-xs font-mono px-1.5 py-0.5 border"
                        style={{ color: "var(--negative)", borderColor: "var(--negative)" }}>
                        Overdue
                      </span>
                    )}
                    {f.attempt > 1 && (
                      <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>
                        Attempt {f.attempt}
                      </span>
                    )}
                  </div>

                  {/* Dates */}
                  <div className="flex flex-wrap gap-4 mb-2">
                    <span className="flex items-center gap-1.5 text-xs font-mono" style={{ color: "var(--muted)" }}>
                      <Calendar size={11} />
                      {isPending ? "Due" : "Sent"}:{" "}
                      {(isPending ? f.dueDate : (f.sentAt ?? f.dueDate))
                        .toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                    </span>
                    <span className="flex items-center gap-1.5 text-xs font-mono" style={{ color: "var(--muted)" }}>
                      Scheduled:{" "}
                      {f.dueDate.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                    </span>
                  </div>

                  {/* Contact */}
                  {(f.contactName || f.contactEmail) && (
                    <div className="flex flex-wrap gap-4 mb-2">
                      {f.contactName && (
                        <span className="flex items-center gap-1.5 text-xs font-mono" style={{ color: "var(--fg)" }}>
                          <User size={11} style={{ color: "var(--muted)" }} />
                          {f.contactName}
                          {f.contactRole && <span style={{ color: "var(--muted)" }}>· {f.contactRole}</span>}
                        </span>
                      )}
                      {f.contactEmail && (
                        <span className="flex items-center gap-1.5 text-xs font-mono" style={{ color: "var(--fg)" }}>
                          <Mail size={11} style={{ color: "var(--muted)" }} />
                          {f.contactEmail}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Notes */}
                  {f.notes && (
                    <div
                      className="mt-2 border-l-4 pl-3 py-1 text-sm"
                      style={{ borderColor: "var(--border-strong)", color: "var(--muted)" }}
                    >
                      {f.notes}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
