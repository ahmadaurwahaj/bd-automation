import { auth } from "@/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { ApplyButton } from "@/components/apply/ApplyButton";
import { ArrowLeft, ExternalLink, MapPin, Globe2, Zap, FileText } from "lucide-react";

const statusLabel: Record<string, string> = {
  NOT_APPLIED: "Not Applied",
  CV_READY: "CV Ready",
  APPLYING: "Applying",
  PENDING_CONFIRMATION: "Pending Confirmation",
  APPLIED: "Applied",
  INTERVIEW: "Interview",
  OFFER: "Offer Received",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};

export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { id } = await params;
  const job = await prisma.job.findUnique({
    where: { id, userId: session.user.id },
    include: {
      cvs: { where: { isBase: false }, orderBy: { createdAt: "desc" }, take: 1 },
      applications: { take: 1 },
    },
  });

  if (!job) notFound();

  const tailoredCV = job.cvs[0] ?? null;
  const hasTailoredCV = !!tailoredCV;
  const isApplied = ["APPLIED", "INTERVIEW", "OFFER", "REJECTED", "WITHDRAWN"].includes(job.status);

  return (
    <div className="p-4 lg:p-8 max-w-5xl">
      {/* Back */}
      <Link
        href="/jobs"
        className="inline-flex items-center gap-1.5 text-xs font-mono mb-6 transition-colors text-[var(--muted)] hover:text-[var(--accent)]"
      >
        <ArrowLeft size={12} /> Back to Jobs
      </Link>

      {/* Header */}
      <div className="mb-6 pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
              {job.source} · {job.companyType ?? "company"}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight">{job.title}</h1>
            <p className="text-lg font-semibold mt-1" style={{ color: "var(--accent)" }}>{job.company}</p>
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
              {job.matchScore !== null && (
                <span
                  className="flex items-center gap-1 text-xs font-mono px-2 py-0.5 border"
                  style={{
                    color: job.matchScore >= 80 ? "var(--positive)" : "var(--accent)",
                    borderColor: job.matchScore >= 80 ? "var(--positive)" : "var(--accent)",
                  }}
                >
                  <Zap size={10} /> {job.matchScore}% match
                </span>
              )}
            </div>
          </div>
          <span
            className="text-xs font-mono px-2 py-1 border flex-shrink-0"
            style={{ color: "var(--muted)", borderColor: "var(--border)" }}
          >
            {statusLabel[job.status] ?? job.status}
          </span>
        </div>
      </div>

      {/* 2-col layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: actions */}
        <div className="space-y-4">
          {/* Salary */}
          {(job.salaryMin || job.salaryMax) && (
            <div className="border-2 p-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <p className="text-xs font-mono uppercase tracking-widest mb-2" style={{ color: "var(--muted)" }}>Salary</p>
              <p className="text-lg font-mono font-semibold">
                {job.salaryMin ? `${(job.salaryMin / 1000).toFixed(0)}k` : ""}
                {job.salaryMin && job.salaryMax ? " – " : ""}
                {job.salaryMax ? `${(job.salaryMax / 1000).toFixed(0)}k` : ""}
                {" "}{job.salaryCurrency}
              </p>
            </div>
          )}

          {/* Gaps */}
          {job.gaps.length > 0 && (
            <div className="border-2 p-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <p className="text-xs font-mono uppercase tracking-widest mb-2" style={{ color: "var(--muted)" }}>Identified Gaps</p>
              <ul className="space-y-1">
                {job.gaps.map((g, i) => (
                  <li key={i} className="text-xs font-mono border-l-2 pl-2" style={{ color: "var(--fg)", borderColor: "var(--negative)" }}>{g}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Application URL */}
          <a
            href={job.applicationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2.5 text-sm font-mono border-2 transition-colors border-[var(--border)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
            style={{ background: "transparent" }}
          >
            <ExternalLink size={13} /> View Original Posting
          </a>

          {/* Craft / View CV */}
          {isApplied ? (
            hasTailoredCV ? (
              <Link
                href={`/jobs/${job.id}/cv`}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-mono border-2 transition-colors hover:bg-[var(--surface-2)]"
                style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
              >
                <FileText size={13} /> View Applied CV
              </Link>
            ) : null
          ) : (
            <Link
              href={`/jobs/${job.id}/cv`}
              className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-2 transition-colors border-[var(--accent)] text-[var(--accent)] hover:bg-[var(--surface-2)]"
              style={{ background: "transparent" }}
            >
              <FileText size={13} /> {hasTailoredCV ? "Edit Tailored CV" : "Craft CV →"}
            </Link>
          )}

          {/* Apply */}
          <ApplyButton jobId={job.id} hasTailoredCV={hasTailoredCV} jobStatus={job.status} />
        </div>

        {/* Right: Job description */}
        <div className="lg:col-span-2">
          <div className="border-2 p-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <p className="text-xs font-mono uppercase tracking-widest mb-4" style={{ color: "var(--muted)" }}>
              Job Description
            </p>
            <div
              className="text-sm leading-relaxed whitespace-pre-wrap"
              style={{ color: "var(--fg)" }}
            >
              {job.description}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
