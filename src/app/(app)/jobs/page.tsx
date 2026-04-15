import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { MapPin, Globe2, DollarSign, Zap, CheckCircle, Clock } from "lucide-react";

const statusColors: Record<string, string> = {
  NOT_APPLIED:         "var(--muted)",
  CV_READY:            "var(--accent)",
  APPLYING:            "var(--accent)",
  PENDING_CONFIRMATION:"var(--accent)",
  APPLIED:             "var(--positive)",
  INTERVIEW:           "var(--positive)",
  OFFER:               "var(--positive)",
  REJECTED:            "var(--negative)",
  WITHDRAWN:           "var(--muted)",
};

const statusLabel: Record<string, string> = {
  NOT_APPLIED:         "Not Applied",
  CV_READY:            "CV Ready",
  APPLYING:            "Applying",
  PENDING_CONFIRMATION:"Pending Confirmation",
  APPLIED:             "Applied",
  INTERVIEW:           "Interview",
  OFFER:               "Offer",
  REJECTED:            "Rejected",
  WITHDRAWN:           "Withdrawn",
};

export default async function JobsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const jobs = await prisma.job.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    include: {
      cvs: { where: { isBase: false }, orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  return (
    <div className="p-4 lg:p-8 max-w-5xl">
      {/* Header */}
      <div className="mb-8 pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
          Auto-Apply
        </p>
        <div className="flex items-end justify-between">
          <h1 className="text-3xl font-semibold tracking-tight">Jobs</h1>
          <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>
            {jobs.length} job{jobs.length !== 1 ? "s" : ""}
          </span>
        </div>
      </div>

      {jobs.length === 0 ? (
        <div
          className="border-2 p-12 flex flex-col items-center text-center"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}
        >
          <Zap size={32} style={{ color: "var(--accent)", marginBottom: 16 }} />
          <p className="text-xs font-mono uppercase tracking-widest mb-2" style={{ color: "var(--muted)" }}>
            No jobs yet
          </p>
          <p className="text-sm" style={{ color: "var(--muted)" }}>
            Jobs will appear here once they are seeded or added via the API.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => {
            const hasTailoredCV = job.cvs.length > 0;
            const statusColor = statusColors[job.status] ?? "var(--muted)";
            const label = statusLabel[job.status] ?? job.status;

            return (
              <Link
                key={job.id}
                href={`/jobs/${job.id}`}
                className="block border-2 p-5 transition-colors group border-[var(--border)] hover:border-[var(--accent)]"
                style={{ background: "var(--surface)" }}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h2 className="text-base font-semibold tracking-tight truncate">{job.title}</h2>
                      {job.matchScore !== null && (
                        <span
                          className="flex-shrink-0 text-xs font-mono px-1.5 py-0.5 border"
                          style={{
                            background: job.matchScore >= 80 ? "var(--positive)" : "var(--accent)",
                            color: "var(--accent-fg)",
                            borderColor: "transparent",
                          }}
                        >
                          {job.matchScore}%
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-semibold" style={{ color: "var(--accent)" }}>{job.company}</p>

                    <div className="flex flex-wrap items-center gap-4 mt-2">
                      {job.location && (
                        <span className="flex items-center gap-1 text-xs font-mono" style={{ color: "var(--muted)" }}>
                          <MapPin size={11} /> {job.location}
                        </span>
                      )}
                      {job.remotePolicy && (
                        <span className="flex items-center gap-1 text-xs font-mono" style={{ color: "var(--muted)" }}>
                          <Globe2 size={11} /> {job.remotePolicy}
                        </span>
                      )}
                      {(job.salaryMin || job.salaryMax) && (
                        <span className="flex items-center gap-1 text-xs font-mono" style={{ color: "var(--muted)" }}>
                          <DollarSign size={11} />
                          {job.salaryMin ? `${(job.salaryMin / 1000).toFixed(0)}k` : ""}
                          {job.salaryMin && job.salaryMax ? " – " : ""}
                          {job.salaryMax ? `${(job.salaryMax / 1000).toFixed(0)}k` : ""}
                          {" "}{job.salaryCurrency}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2 flex-shrink-0">
                    <span
                      className="text-xs font-mono px-2 py-1 border"
                      style={{ color: statusColor, borderColor: statusColor }}
                    >
                      {label}
                    </span>
                    {hasTailoredCV ? (
                      <span className="flex items-center gap-1 text-xs font-mono" style={{ color: "var(--positive)" }}>
                        <CheckCircle size={11} /> CV Ready
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-xs font-mono" style={{ color: "var(--muted)" }}>
                        <Clock size={11} /> No CV
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
