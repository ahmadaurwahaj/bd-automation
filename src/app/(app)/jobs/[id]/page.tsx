import { auth } from "@/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { ApplyButton } from "@/components/apply/ApplyButton";
import { JobSidebarActions } from "@/components/jobs/JobSidebarActions";
import { BackButton } from "@/components/shared/BackButton";
import { MatchRing } from "@/components/shared/MatchRing";
import { ArrowLeft, MapPin, Globe2, Zap, CheckCircle2, Calendar, AlertTriangle } from "lucide-react";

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
  const matchLabel =
    job.matchScore == null ? "Not Yet" :
    job.matchScore >= 85 ? "Excellent" :
    job.matchScore >= 70 ? "Strong" :
    job.matchScore >= 55 ? "Good" :
    job.matchScore >= 40 ? "Partial" :
    "Low";
  const inferredSalaryPeriod =
    job.salaryPeriod ??
    (/(?:\/\s*(?:month|monat|mo\.?|mth)|\b(?:pro|per)?\s*(?:monat|monate|monatsgehalt|monatlich|monthly|mtl\.?|month)\b)/i.test(job.description)
      ? "monthly"
      : /(?:\/\s*(?:hour|hr|h|stunde)|\b(?:hour|hourly|stunde|stündlich)\b)/i.test(job.description)
        ? "hourly"
        : /\b(?:jährlich|year|yearly|annual|annually|jahresgehalt)\b/i.test(job.description)
          ? "annual"
          : null);
  const salaryPeriodLabel =
    inferredSalaryPeriod === "monthly" ? "Monthly" :
    inferredSalaryPeriod === "hourly" ? "Hourly" :
    inferredSalaryPeriod === "annual" ? "Annual" :
    null;

  return (
    <div className="p-8 lg:p-12 max-w-7xl mx-auto space-y-12">
      {/* Editorial Hero Header */}
      <div style={{ borderBottom: "1px solid var(--border)", paddingBottom: 40 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 12 }}>
          <BackButton label="Discover" />
          <div style={{ height: 1, flex: 1, background: "var(--border)", opacity: 0.5 }} />
          <span style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.15em" }}>
            {job.source} {job.companyType ? `• ${job.companyType}` : ""}
          </span>
        </div>
        
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 40 }}>
          <div style={{ flex: 1 }}>
            <h1 style={{ 
              fontFamily: "var(--font-cormorant), Georgia, serif", 
              fontSize: 56, 
              fontWeight: 400, 
              fontStyle: "italic", 
              color: "var(--fg)", 
              letterSpacing: "-1px",
              lineHeight: 1,
              marginBottom: 16
            }}>
              {job.title.split(" ").slice(0, -1).join(" ")} <span style={{ fontStyle: "normal", fontWeight: 600 }}>{job.title.split(" ").slice(-1)}</span>
            </h1>
            <p style={{ fontSize: 24, fontFamily: "var(--font-plus-jakarta)", fontWeight: 300, color: "var(--accent)", letterSpacing: "-0.5px" }}>
              {job.company}
            </p>
          </div>
          <div style={{ width: 80, height: 80, borderRadius: 16, background: "var(--surface)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, fontFamily: "var(--font-cormorant)", color: "var(--accent)", boxShadow: "var(--shadow-sm)" }}>
            {job.company[0]}
          </div>
        </div>
      </div>

      {/* The Data Gallery (KPIs) */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Primary Match - Centerpiece */}
        <div style={{ 
          gridColumn: "span 2", background: "var(--surface)", border: "1px solid var(--border)", 
          borderRadius: 16, padding: "32px 40px", boxShadow: "var(--shadow)",
          display: "flex", alignItems: "center", gap: 32
        }}>
          <div style={{ width: 100, height: 100, flexShrink: 0 }}>
            <MatchRing pct={job.matchScore || 0} size={100} strokeWidth={8} />
          </div>
          <div>
            <p style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Match Index</p>
            <p style={{ fontFamily: "var(--font-cormorant)", fontSize: 32, fontStyle: "italic", color: "var(--fg)", lineHeight: 1.1 }}>
              {matchLabel} <span style={{ fontStyle: "normal", fontWeight: 600 }}>Fit</span>
            </p>
            <p style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>Based on your skills and experience</p>
          </div>
        </div>

        {/* Compensation */}
        <div style={{ 
          background: "var(--bg-2)", border: "1px solid var(--border)", 
          borderRadius: 16, padding: "32px", display: "flex", flexDirection: "column", justifyContent: "center"
        }}>
          <p style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 16 }}>Salary Range</p>
          <p style={{ fontFamily: "var(--font-cormorant)", fontSize: 44, fontWeight: 300, color: "var(--fg)", letterSpacing: "-2px", lineHeight: 1 }}>
            {job.salaryMin ? `${(job.salaryMin / 1000).toFixed(0)}k` : ""}
            {job.salaryMin && job.salaryMax ? "–" : ""}
            {job.salaryMax ? `${(job.salaryMax / 1000).toFixed(0)}k` : ""}
            {!job.salaryMin && !job.salaryMax ? "TBD" : ""}
          </p>
          <p style={{ fontSize: 13, color: "var(--muted)", marginTop: 8 }}>
            {job.salaryCurrency}{salaryPeriodLabel ? ` • ${salaryPeriodLabel}` : ""}
          </p>
        </div>

        {/* Workplace Details */}
        <div style={{ 
          background: "var(--surface)", border: "1px solid var(--border)", 
          borderRadius: 16, padding: "32px", display: "flex", flexDirection: "column", justifyContent: "center"
        }}>
          <p style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 16 }}>Workplace</p>
          <p style={{ fontSize: 20, fontWeight: 600, color: "var(--fg)" }}>{job.remotePolicy || "On-site"}</p>
          <p style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>{job.location || "Global Role"}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
        {/* Main Editorial Content */}
        <div className="lg:col-span-2 space-y-12">
          {/* Match Insights - Cards Grid */}
          {job.matchReasons.length > 0 && (
            <div style={{ 
              background: "var(--surface)", border: "1px solid var(--border)", 
              borderRadius: 16, padding: "32px 36px", boxShadow: "var(--shadow-sm)",
              borderTop: "4px solid var(--accent)"
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
                <Zap size={18} style={{ color: "var(--accent)" }} />
                <h2 style={{ fontSize: 12, fontWeight: 700, color: "var(--fg)", textTransform: "uppercase", letterSpacing: "0.1em" }}>Why this role fits</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {job.matchReasons.map((r, i) => (
                  <div key={i} style={{ display: "flex", gap: 12 }}>
                    <div style={{ marginTop: 4, width: 18, height: 18, borderRadius: 4, background: "var(--positive-bg)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <CheckCircle2 size={12} style={{ color: "var(--positive)" }} />
                    </div>
                    <div>
                      <p style={{ fontSize: 14, fontWeight: 600, color: "var(--fg)", marginBottom: 4 }}>
                        {r.split(": ")[0]}
                      </p>
                      <p style={{ fontSize: 13.5, color: "var(--muted)", lineHeight: 1.5 }}>
                        {r.split(": ")[1] || r}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Editorial Job Description */}
          <div className="space-y-6">
            <h2 style={{ 
              fontSize: 11, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", 
              letterSpacing: "0.15em", borderBottom: "1px solid var(--border)", paddingBottom: 12 
            }}>
              The Opportunity Description
            </h2>
            <div style={{ 
              fontSize: 17, lineHeight: 1.9, color: "var(--fg)", 
              fontFamily: "var(--font-plus-jakarta)", fontWeight: 350
            }}>
              {job.description ? (
                <>
                  <span style={{ 
                    float: "left", fontSize: 64, lineHeight: "50px", 
                    paddingTop: 8, paddingRight: 12, paddingLeft: 3,
                    fontFamily: "var(--font-cormorant)", fontWeight: 600,
                    color: "var(--accent)"
                  }}>
                    {job.description[0]}
                  </span>
                  {job.description.slice(1).split("\n").map((para, i) => (
                    <p key={i} style={{ marginBottom: 24 }}>{para}</p>
                  ))}
                </>
              ) : (
                <p style={{ fontStyle: "italic", color: "var(--muted)" }}>Complete details available on original posting.</p>
              )}
            </div>
          </div>
        </div>

        {/* Refined Workflow Sidebar */}
        <div className="space-y-8">
          <JobSidebarActions 
            job={{ id: job.id, status: job.status, title: job.title, applicationUrl: job.applicationUrl }}
            hasTailoredCV={hasTailoredCV}
            isApplied={isApplied}
          />

          {/* Metadata Fact Sheet */}
          <div style={{ background: "var(--bg-2)", borderRadius: 16, padding: "28px", border: "1px solid var(--border)" }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 20 }}>Fact Sheet</p>
            <div className="space-y-6">
              <div>
                <p style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Source</p>
                <p style={{ fontSize: 14, fontWeight: 500, color: "var(--fg)", marginTop: 2 }}>{job.source} Platform</p>
              </div>
              <div>
                <p style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Publication Date</p>
                <p style={{ fontSize: 14, fontWeight: 500, color: "var(--fg)", marginTop: 2 }}>
                  {job.postedAt ? job.postedAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "Recently Discovered"}
                </p>
              </div>
              {job.companyType && (
                <div>
                  <p style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Organization</p>
                  <p style={{ fontSize: 14, fontWeight: 500, color: "var(--fg)", marginTop: 2 }}>{job.companyType}</p>
                </div>
              )}
            </div>
          </div>

          {/* Risk Audit */}
          {job.gaps.length > 0 && (
            <div style={{ padding: "24px", borderLeft: "3px solid var(--cta)", background: "var(--surface)" }}>
              <p style={{ fontSize: 11, fontWeight: 700, color: "var(--cta)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 12 }}>Gap Analysis</p>
              <ul className="space-y-3">
                {job.gaps.map((g, i) => (
                  <li key={i} className="flex items-start gap-3" style={{ fontSize: 13, color: "var(--muted)", lineHeight: 1.4 }}>
                    <div style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--cta)", marginTop: 6, flexShrink: 0 }} />
                    {g}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
