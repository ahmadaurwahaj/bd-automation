import { auth } from "@/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { ApplyButton } from "@/components/apply/ApplyButton";
import { StatusUpdater } from "@/components/jobs/StatusUpdater";
import { DeleteJobButton } from "@/components/jobs/DeleteJobButton";
import { ScheduleFollowUpModal } from "@/components/followups/ScheduleFollowUpModal";
import { ArrowLeft, ExternalLink, MapPin, Globe2, Zap, FileText, CheckCircle2, Calendar, AlertTriangle } from "lucide-react";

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
      <style>{`.job-back-link { color: var(--muted); } .job-back-link:hover { color: var(--accent); }`}</style>
      <Link
        href="/jobs"
        className="job-back-link inline-flex items-center gap-1.5 text-xs mb-6 transition-colors"
        style={{ textDecoration: "none", fontWeight: 500 }}
      >
        <ArrowLeft size={12} /> Back to Jobs
      </Link>

      {/* Header */}
      <div className="mb-6 pb-6" style={{ borderBottom: "1px solid var(--border)" }}>
        <div className="flex items-start gap-4">
          {/* Company logo placeholder */}
          <div style={{
            width: 54, height: 54, borderRadius: 12, flexShrink: 0,
            background: "var(--surface)", border: "1px solid var(--border)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontFamily: "var(--font-cormorant), Georgia, serif",
            fontSize: 24, fontWeight: 500, color: "var(--accent)",
            boxShadow: "var(--shadow-sm)",
          }}>
            {job.company[0]}
          </div>

          <div className="flex-1 min-w-0">
            <p style={{ fontSize: 11.5, fontWeight: 500, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>
              {job.source}{job.companyType ? ` · ${job.companyType}` : ""}
            </p>
            <h1 style={{
              fontFamily: "var(--font-cormorant), Georgia, serif",
              fontSize: "clamp(24px, 3.5vw, 32px)",
              fontWeight: 400, color: "var(--fg)", letterSpacing: "-0.5px",
              lineHeight: 1.15, marginBottom: 6,
            }}>
              {job.title}
            </h1>
            <p style={{ fontSize: 16, fontWeight: 600, color: "var(--accent)", marginBottom: 8 }}>{job.company}</p>
            <div className="flex flex-wrap items-center gap-3">
              {job.location && (
                <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--muted)" }}>
                  <MapPin size={11} /> {job.location}
                </span>
              )}
              {job.remotePolicy && (
                <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--muted)" }}>
                  <Globe2 size={11} /> {job.remotePolicy}
                </span>
              )}
              {job.matchScore !== null && (
                <span style={{
                  display: "flex", alignItems: "center", gap: 4, fontSize: 12,
                  padding: "3px 10px", borderRadius: 5,
                  background: job.matchScore >= 80 ? "var(--positive-bg)" : "var(--accent-light)",
                  color: job.matchScore >= 80 ? "var(--positive)" : "var(--accent)",
                  fontWeight: 600,
                }}>
                  <Zap size={10} /> {job.matchScore}% match
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2-col layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: actions */}
        <div className="space-y-4">
          {/* Status updater */}
          <div style={{
            background: "var(--surface)", border: "1px solid var(--border)",
            borderRadius: 12, padding: 16, boxShadow: "var(--shadow-sm)",
          }}>
            <StatusUpdater jobId={job.id} currentStatus={job.status} />
          </div>

          {/* Salary */}
          {(job.salaryMin || job.salaryMax) && (
            <div style={{
              background: "var(--surface)", border: "1px solid var(--border)",
              borderRadius: 12, padding: 16, boxShadow: "var(--shadow-sm)",
            }}>
              <p style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Salary</p>
              <p style={{
                fontFamily: "var(--font-cormorant), Georgia, serif",
                fontSize: 28, fontWeight: 300, color: "var(--fg)", letterSpacing: "-0.5px",
              }}>
                {job.salaryMin ? `${(job.salaryMin / 1000).toFixed(0)}k` : ""}
                {job.salaryMin && job.salaryMax ? " – " : ""}
                {job.salaryMax ? `${(job.salaryMax / 1000).toFixed(0)}k` : ""}
                {" "}{job.salaryCurrency}
              </p>
            </div>
          )}

          {/* Requirements I match */}
          {job.matchReasons.length > 0 && (
            <div style={{
              background: "var(--surface)", border: "1px solid var(--border)",
              borderRadius: 12, padding: 16, boxShadow: "var(--shadow-sm)",
            }}>
              <p style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>
                Requirements I Match
              </p>
              <ul className="space-y-1.5">
                {job.matchReasons.map((r, i) => (
                  <li key={i} className="flex items-start gap-2" style={{ fontSize: 12.5, color: "var(--fg)" }}>
                    <CheckCircle2 size={12} className="flex-shrink-0 mt-0.5" style={{ color: "var(--positive)" }} />
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Gaps */}
          {job.gaps.length > 0 && (
            <div style={{
              background: "var(--surface)", border: "1px solid var(--border)",
              borderRadius: 12, padding: 16, boxShadow: "var(--shadow-sm)",
            }}>
              <p style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>
                Gaps
              </p>
              <ul className="space-y-1.5">
                {job.gaps.map((g, i) => (
                  <li key={i} className="flex items-start gap-2" style={{ fontSize: 12.5, color: "var(--muted)" }}>
                    <AlertTriangle size={12} className="flex-shrink-0 mt-0.5" style={{ color: "var(--cta)" }} />
                    {g}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Posted date */}
          {job.postedAt && (
            <div className="flex items-center gap-2" style={{ fontSize: 12, color: "var(--muted)" }}>
              <Calendar size={11} />
              Posted {job.postedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
            </div>
          )}

          {/* Action buttons */}
          <a
            href={job.applicationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 w-full"
            style={{
              fontSize: 13, fontWeight: 500, padding: "10px 16px",
              borderRadius: 8, border: "1px solid var(--border)",
              color: "var(--muted)", background: "var(--surface)",
              textDecoration: "none", transition: "all 0.15s",
              justifyContent: "center",
            }}
          >
            <ExternalLink size={13} /> View Original Posting
          </a>

          {isApplied ? (
            hasTailoredCV ? (
              <Link
                href={`/jobs/${job.id}/cv`}
                className="flex items-center gap-2 w-full"
                style={{
                  fontSize: 13, fontWeight: 500, padding: "10px 16px",
                  borderRadius: 8, border: "1px solid var(--border)",
                  color: "var(--muted)", background: "var(--surface)",
                  textDecoration: "none", transition: "all 0.15s",
                  justifyContent: "center",
                }}
              >
                <FileText size={13} /> View Applied CV
              </Link>
            ) : null
          ) : (
            <Link
              href={`/jobs/${job.id}/cv`}
              className="flex items-center gap-2 w-full"
              style={{
                fontSize: 13, fontWeight: 600, padding: "10px 16px",
                borderRadius: 8, border: "1px solid var(--accent)",
                color: "var(--accent)", background: "var(--accent-light)",
                textDecoration: "none", transition: "all 0.15s",
                justifyContent: "center",
              }}
            >
              <FileText size={13} /> {hasTailoredCV ? "Edit Tailored CV" : "Craft CV →"}
            </Link>
          )}

          <ApplyButton jobId={job.id} hasTailoredCV={hasTailoredCV} jobStatus={job.status} />
          <ScheduleFollowUpModal jobId={job.id} jobTitle={job.title} />

          <div className="pt-2" style={{ borderTop: "1px solid var(--border)" }}>
            <DeleteJobButton jobId={job.id} variant="full" redirectTo="/jobs" />
          </div>
        </div>

        {/* Right: Job description */}
        <div className="lg:col-span-2">
          <div style={{
            background: "var(--surface)", border: "1px solid var(--border)",
            borderRadius: 12, padding: "24px 28px", boxShadow: "var(--shadow-sm)",
          }}>
            <p style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 16 }}>
              Job Description
            </p>
            {job.description ? (
              <div style={{ fontSize: 14, lineHeight: 1.75, color: "var(--fg)", whiteSpace: "pre-wrap" }}>
                {job.description}
              </div>
            ) : (
              <p style={{ fontSize: 13, fontStyle: "italic", color: "var(--muted)" }}>
                No description provided.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
