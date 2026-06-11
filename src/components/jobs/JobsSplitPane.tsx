"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MatchRing } from "@/components/shared/MatchRing";
import { JobImportPanel } from "@/components/jobs/JobImportPanel";
import { FileText, Star, Trash2 } from "lucide-react";
import { ApplyButton } from "@/components/apply/ApplyButton";

/* ── Tokens ── */
const BG     = "#F4F0E8";
const SBGW   = "#FEFCF8";
const TEAL   = "#1B4A5C";
const TEAL_L = "#EBF3F6";
const RUST   = "#BF5B27";
const RUST_L = "#FBF0E9";
const TEXT   = "#18140E";
const MUT    = "#8A7D6B";
const BDR    = "rgba(24,20,14,0.08)";
const CARD   = "#FFFFFF";
const SHADOW_S = "0 1px 3px rgba(24,20,14,0.05), 0 4px 12px rgba(24,20,14,0.05)";
const SHADOW   = "0 1px 4px rgba(24,20,14,0.04), 0 6px 24px rgba(24,20,14,0.06)";
const SERIF    = "Cormorant Garamond, Georgia, serif";

/* ── Icons ── */
const IcSearch = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
  </svg>
);
const IcSpark = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5z"/>
    <path d="M19 15l.6 1.8 1.8.6-1.8.6L19 20l-.6-1.8-1.8-.6 1.8-.6z"/>
  </svg>
);
const IcPin = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
  </svg>
);
const IcClock = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
  </svg>
);
const IcCheck = () => (
  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12"/>
  </svg>
);

/* ── Types ── */
export interface JobItem {
  id: string;
  title: string;
  company: string;
  location: string | null;
  remotePolicy: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: string | null;
  description: string;
  matchScore: number | null;
  matchReasons: string[];
  gaps: string[];
  matchBreakdown: unknown;
  matchConfidence: number | null;
  matchWarnings: string[];
  matchScoringVersion: string | null;
  status: string;
  source: string;
  postedAt: Date | null;
  applicationUrl: string;
  companyType: string | null;
  isShortlisted?: boolean;
  hasTailoredCV?: boolean;
}

interface JobMatchBreakdown {
  skills: number | null;
  role: number | null;
  seniority: number | null;
  experience: number | null;
  location: number | null;
  language: number | null;
  employment: number | null;
  salary: number | null;
  hardBlockerPenalty: number;
}

/* ── Helpers ── */
function matchColor(pct: number) {
  if (pct >= 90) return TEAL;
  if (pct >= 80) return "#7C5E2A";
  return MUT;
}

function salaryPeriodSuffix(period: string | null) {
  if (period === "monthly") return "/mo";
  if (period === "hourly") return "/hr";
  if (period === "annual") return "/yr";
  return "";
}

function inferSalaryPeriod(period: string | null, description: string) {
  if (period) return period;
  if (/(?:\/\s*(?:month|monat|mo\.?|mth)|\b(?:pro|per)?\s*(?:monat|monate|monatsgehalt|monatlich|monthly|mtl\.?|month)\b)/i.test(description)) return "monthly";
  if (/(?:\/\s*(?:hour|hr|h|stunde)|\b(?:hour|hourly|stunde|stündlich)\b)/i.test(description)) return "hourly";
  if (/\b(?:jährlich|year|yearly|annual|annually|jahresgehalt)\b/i.test(description)) return "annual";
  return null;
}

function formatSalary(min: number | null, max: number | null, currency: string | null, period: string | null, description: string) {
  if (!min && !max) return null;
  const sym = currency === "USD" ? "$" : currency === "GBP" ? "£" : "€";
  const fmt = (n: number) => n >= 1000 ? `${sym}${Math.round(n / 1000)}k` : `${sym}${n}`;
  const suffix = salaryPeriodSuffix(inferSalaryPeriod(period, description));
  if (min && max) return `${fmt(min)}–${fmt(max)}${suffix}`;
  if (min) return `${fmt(min)}+${suffix}`;
  return `${fmt(max!)}${suffix}`;
}

function timeAgo(date: Date | null) {
  if (!date) return null;
  const h = Math.floor((Date.now() - new Date(date).getTime()) / 3_600_000);
  if (h < 1) return "just now";
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d === 1) return "1d ago";
  if (d < 7) return `${d}d ago`;
  return `${Math.floor(d / 7)}w ago`;
}

function trimTerminalPunctuation(value: string) {
  return value.trim().replace(/[.!?]+$/g, "");
}

function toSentence(value: string) {
  const text = trimTerminalPunctuation(value);
  return text ? `${text}.` : "";
}

function formatInlineList(values: string[]) {
  if (values.length <= 1) return values[0] ?? "";
  if (values.length === 2) return `${values[0]} and ${values[1]}`;
  return `${values.slice(0, -1).join(", ")}, and ${values[values.length - 1]}`;
}

function formatMatchReason(reason: string) {
  const text = trimTerminalPunctuation(reason);
  const skillsPrefix = "Matches key skills:";

  if (text.startsWith(skillsPrefix)) {
    const skills = text
      .slice(skillsPrefix.length)
      .split(",")
      .map((skill) => skill.trim())
      .filter(Boolean);

    return skills.length > 0 ? `Key skills match: ${formatInlineList(skills)}` : "Key skills match";
  }

  return text;
}

function buildAiText(job: JobItem) {
  const match = job.matchScore ?? 0;
  const roleMismatch = job.gaps.find((gap) => gap.toLowerCase().startsWith("role mismatch:"));
  if (job.matchReasons.length === 0 && job.gaps.length === 0) {
    return `Your profile matches this role at ${match}%. Review the requirements and tailor your application accordingly.`;
  }
  const strengths = job.matchReasons.slice(0, 2).map(formatMatchReason).filter(Boolean);
  const gap = job.gaps[0];
  const strengthText = strengths.length > 0 ? ` Strengths: ${strengths.map(toSentence).join(" ")}` : "";
  const reviewText = gap ? ` Review before applying: ${toSentence(gap)}` : "";

  if (roleMismatch) {
    const additionalGap = gap && gap !== roleMismatch ? ` Also review: ${toSentence(gap)}` : "";
    return `Low match. ${toSentence(roleMismatch)}${additionalGap}`.trim();
  }

  if (match >= 85) {
    return `Excellent match.${strengthText}`.trim();
  }
  if (match >= 70) {
    return `Strong match.${strengthText}${reviewText}`.trim();
  }
  if (match >= 55) {
    return `Good match with some gaps.${strengthText}${reviewText}`.trim();
  }
  if (match >= 40) {
    return `Partial match.${strengths.length > 0 ? ` Some alignment: ${strengths.map(toSentence).join(" ")}` : ""}${reviewText}`.trim();
  }
  return `Low match. ${gap ? `Main gap: ${toSentence(gap)}` : "The role does not align strongly with your profile."}`;
}

function readBreakdown(value: unknown): JobMatchBreakdown | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const score = (key: string) => typeof record[key] === "number" ? Math.max(0, Math.min(100, Math.round(record[key] as number))) : null;

  return {
    skills: score("skills"),
    role: score("role"),
    seniority: score("seniority"),
    experience: score("experience"),
    location: score("location"),
    language: score("language"),
    employment: score("employment"),
    salary: score("salary"),
    hardBlockerPenalty: typeof record.hardBlockerPenalty === "number" ? Math.max(0, Math.round(record.hardBlockerPenalty)) : 0,
  };
}

const FILTERS = ["All Roles", "Remote Only", "High Match (90%+)", "Full-time"] as const;

const BROWSE_STATUSES = new Set(["NOT_APPLIED", "CV_READY"]);

/* ── Main Component ── */
export function JobsSplitPane({ jobs, selectedJobId }: { jobs: JobItem[]; selectedJobId: string | null }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(selectedJobId ?? jobs[0]?.id ?? null);
  const [filter, setFilter] = useState<string>("All Roles");
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"browse" | "starred">("browse");

  const browseJobs = jobs.filter((j) => BROWSE_STATUSES.has(j.status));
  const starredJobs = jobs.filter((j) => j.isShortlisted);
  const baseList   = tab === "browse" ? browseJobs : starredJobs;

  const shown = baseList.filter((j) => {
    if (q && ![j.title, j.company].join(" ").toLowerCase().includes(q.toLowerCase())) return false;
    if (tab === "browse") {
      if (filter === "Remote Only" && j.remotePolicy !== "remote") return false;
      if (filter === "High Match (90%+)" && (j.matchScore ?? 0) < 90) return false;
    }
    return true;
  });

  const resolvedSelectedId = selectedJobId ?? selectedId;
  const selectedExists = resolvedSelectedId ? jobs.some((job) => job.id === resolvedSelectedId) : false;
  const selectedIsVisible = resolvedSelectedId ? shown.some((job) => job.id === resolvedSelectedId) : false;
  const effectiveSelectedId = resolvedSelectedId && selectedExists && (selectedJobId || selectedIsVisible)
    ? resolvedSelectedId
    : shown[0]?.id ?? null;
  const sel = effectiveSelectedId ? jobs.find((job) => job.id === effectiveSelectedId) ?? null : null;
  const selectedBreakdown = sel ? readBreakdown(sel.matchBreakdown) : null;

  const selectJob = (job: JobItem) => {
    setSelectedId(job.id);
    router.replace(`/jobs?jobId=${job.id}`, { scroll: false });
  };

  return (
    <div style={{ display: "flex", flex: 1, height: "100%", overflow: "hidden" }}>

      <div style={{ width: 360, flexShrink: 0, display: "flex", flexDirection: "column", height: "100%", borderRight: `1px solid ${BDR}`, background: SBGW }}>

        <div style={{ padding: "20px 20px 14px", borderBottom: `1px solid ${BDR}` }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <h2 style={{ fontFamily: SERIF, fontSize: 24, fontWeight: 400, color: TEXT, letterSpacing: "-0.3px", fontStyle: "italic" }}>
              {tab === "browse" ? (<>Browse <span style={{ fontStyle: "normal", fontWeight: 600 }}>Jobs</span></>) : (<>My <span style={{ fontStyle: "normal", fontWeight: 600 }}>Starred</span></>)}
            </h2>
            <JobImportPanel />
          </div>

          <div style={{ display: "flex", gap: 4, marginBottom: 14, background: "rgba(24,20,14,0.05)", borderRadius: 8, padding: 4 }}>
            {(["browse", "starred"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                style={{
                  flex: 1, padding: "6px 0", borderRadius: 6, cursor: "pointer", border: "none",
                  fontFamily: "Plus Jakarta Sans, sans-serif", fontSize: 12.5, fontWeight: tab === t ? 600 : 400,
                  background: tab === t ? CARD : "transparent",
                  color: tab === t ? TEXT : MUT,
                  boxShadow: tab === t ? SHADOW_S : "none",
                  transition: "all 0.15s",
                }}
              >
                {t === "browse" ? "Browse" : "Starred"}
                <span style={{
                  marginLeft: 8, padding: "2px 6px", borderRadius: 4,
                  background: tab === t ? "rgba(24,20,14,0.06)" : "transparent",
                  color: tab === t ? TEXT : MUT, fontSize: 11, fontWeight: 600,
                }}>
                  {t === "browse" ? browseJobs.length : starredJobs.length}
                </span>
              </button>
            ))}
          </div>

          <div style={{
            display: "flex", alignItems: "center", gap: 8,
            background: CARD, border: `1px solid ${BDR}`, borderRadius: 8,
            padding: "9px 13px", boxShadow: SHADOW_S, marginBottom: 10,
          }}>
            <span style={{ color: MUT, flexShrink: 0 }}><IcSearch /></span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={tab === "browse" ? "Search roles or companies…" : "Search starred…"}
              style={{ border: "none", background: "transparent", flex: 1, fontSize: 13.5, color: TEXT, outline: "none", fontFamily: "Plus Jakarta Sans, sans-serif" }}
            />
          </div>

          {tab === "browse" && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {FILTERS.map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  style={{
                    padding: "5px 11px", borderRadius: 6, cursor: "pointer",
                    fontFamily: "Plus Jakarta Sans, sans-serif",
                    border: `1px solid ${filter === f ? TEAL : BDR}`,
                    background: filter === f ? TEAL_L : "transparent",
                    color: filter === f ? TEAL : MUT,
                    fontSize: 12, fontWeight: filter === f ? 600 : 400,
                  }}
                >{f}</button>
              ))}
            </div>
          )}
          <div style={{ marginTop: 10, fontSize: 11.5, color: MUT }}>{shown.length} {tab === "browse" ? "role" : "star"}{shown.length !== 1 ? "s" : ""}</div>
        </div>

        <div style={{ overflowY: "auto", flex: 1, padding: "10px 12px" }}>
          {shown.map((job) => {
            const active = sel?.id === job.id;
            const mc = matchColor(job.matchScore ?? 0);
            const hot = (job.matchScore ?? 0) >= 90;
            const salary = formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency, job.salaryPeriod, job.description);
            const location = job.remotePolicy === "remote" ? "Remote" : job.location ?? "—";
            const posted = timeAgo(job.postedAt);

            return (
              <div
                key={job.id}
                onClick={() => selectJob(job)}
                style={{
                  padding: "15px 16px", borderRadius: 10, marginBottom: 6, cursor: "pointer",
                  background: active ? TEAL_L : CARD,
                  border: `1px solid ${active ? "rgba(27,74,92,0.22)" : BDR}`,
                  boxShadow: active ? "0 2px 12px rgba(27,74,92,0.1)" : SHADOW_S,
                  transition: "all 0.14s",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 7 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 2 }}>
                      {hot && (
                        <span style={{ fontSize: 9, fontWeight: 700, color: RUST, background: RUST_L, padding: "2px 6px", borderRadius: 4, letterSpacing: "0.06em", flexShrink: 0 }}>
                          HOT
                        </span>
                      )}
                      <span style={{ fontSize: 13.5, fontWeight: 600, color: TEXT }}>{job.title}</span>
                    </div>
                    <div style={{ fontSize: 12, color: MUT }}>{job.company}</div>
                  </div>
                  {job.matchScore !== null && (
                    <div style={{ display: "flex", alignItems: "center", gap: 5, flexShrink: 0, marginLeft: 8 }}>
                      <MatchRing pct={job.matchScore} size={28} color={mc} strokeWidth={2.5} />
                      <span style={{ fontSize: 12, fontWeight: 700, color: mc }}>{job.matchScore}%</span>
                    </div>
                  )}
                </div>
                <div style={{ display: "flex", gap: 12, fontSize: 11.5, color: MUT, alignItems: "center" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 3 }}><IcPin /> {location}</span>
                  {salary && <span>{salary}</span>}
                  {posted && <span style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 3 }}><IcClock /> {posted}</span>}
                </div>
              </div>
            );
          })}
          {shown.length === 0 && (
            <div style={{ textAlign: "center", color: MUT, fontSize: 13, padding: "48px 0" }}>
              No roles match your filters.
            </div>
          )}
        </div>
      </div>

      {sel ? (
        <div style={{ flex: 1, overflowY: "auto", padding: "36px 48px", background: BG }}>

          {/* Header */}
          <div style={{ display: "flex", flexDirection: "column", gap: 24, marginBottom: 32 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div style={{ display: "flex", gap: 18, alignItems: "flex-start" }}>
                <div style={{
                  width: 54, height: 54, borderRadius: 12, flexShrink: 0,
                  background: CARD, border: `1px solid ${BDR}`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontFamily: SERIF, fontSize: 24, fontWeight: 500, color: TEAL,
                  boxShadow: SHADOW_S,
                }}>
                  {sel.company[0]}
                </div>
                <div>
                  <h1 style={{ fontFamily: SERIF, fontSize: 30, fontWeight: 400, color: TEXT, letterSpacing: "-0.5px", lineHeight: 1.15, marginBottom: 6 }}>
                    {sel.title}
                  </h1>
                  <div style={{ display: "flex", gap: 18, fontSize: 13.5, color: MUT, flexWrap: "wrap", alignItems: "center" }}>
                    <span style={{ fontWeight: 600, color: TEXT }}>{sel.company}</span>
                    {(sel.remotePolicy || sel.location) && (
                      <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <IcPin /> {sel.remotePolicy === "remote" ? "Remote" : sel.location}
                      </span>
                    )}
                    {formatSalary(sel.salaryMin, sel.salaryMax, sel.salaryCurrency, sel.salaryPeriod, sel.description) && (
                      <span>{formatSalary(sel.salaryMin, sel.salaryMax, sel.salaryCurrency, sel.salaryPeriod, sel.description)}</span>
                    )}
                    {sel.postedAt && (
                      <span style={{ display: "flex", alignItems: "center", gap: 3 }}>
                        <IcClock /> Posted {timeAgo(sel.postedAt)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Secondary Actions */}
              <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                {!sel.isShortlisted && (
                  <button
                    title="Not Interested"
                    onClick={async () => {
                      if (!confirm(`Are you sure you're not interested in ${sel.company}? This will delete the job.`)) return;
                      try {
                        await fetch(`/api/jobs/${sel.id}`, { method: "DELETE" });
                        setSelectedId(null);
                        router.replace("/jobs", { scroll: false });
                        router.refresh();
                      } catch (e) {
                        console.error("Failed to delete job", e);
                      }
                    }}
                    style={{
                      width: 36, height: 36, borderRadius: 8, cursor: "pointer",
                      border: `1px solid ${BDR}`, background: "transparent", color: "var(--negative)",
                      display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.15s",
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = "var(--negative-bg)"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
                <button
                  title={sel.isShortlisted ? "Unstar" : "Star"}
                  onClick={async () => {
                    try {
                      await fetch(`/api/jobs/${sel.id}/star`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ isShortlisted: !sel.isShortlisted }),
                      });
                      router.refresh();
                    } catch (e) {
                      console.error("Failed to star job", e);
                    }
                  }}
                  style={{
                    width: 36, height: 36, borderRadius: 8, cursor: "pointer",
                    border: `1px solid ${BDR}`, background: sel.isShortlisted ? "#FFF8E7" : "transparent", 
                    color: sel.isShortlisted ? "#D4A017" : MUT,
                    display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.15s",
                  }}
                >
                  <Star size={16} fill={sel.isShortlisted ? "#D4A017" : "none"} strokeWidth={sel.isShortlisted ? 1 : 2} />
                </button>
              </div>
            </div>

            {/* Primary Actions */}
            <div style={{ display: "flex", gap: 12, paddingLeft: 72 }}>
              <Link
                href={`/jobs/${sel.id}/cv`}
                style={{
                  padding: "10px 20px", borderRadius: 8, cursor: "pointer", fontSize: 13.5, fontWeight: 600,
                  border: `1px solid ${TEAL}`, background: TEAL_L, color: TEAL,
                  textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 8,
                  transition: "all 0.15s",
                }}
              >
                <FileText size={15} />
                Craft CV →
              </Link>
              <ApplyButton
                jobId={sel.id}
                hasTailoredCV={sel.hasTailoredCV ?? false}
                jobStatus={sel.status}
              />
              {sel.applicationUrl && (
                <a
                  href={sel.applicationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    padding: "10px 16px", borderRadius: 8, cursor: "pointer",
                    border: `1px solid ${BDR}`, background: "transparent",
                    color: MUT, fontSize: 13, fontWeight: 500,
                    textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6,
                    transition: "all 0.15s",
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = TEAL; e.currentTarget.style.color = TEAL; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = BDR; e.currentTarget.style.color = MUT; }}
                >
                  View Posting ↗
                </a>
              )}
            </div>
          </div>

          {/* Tags */}
          <div style={{ display: "flex", gap: 6, marginBottom: 24, flexWrap: "wrap" }}>
            {sel.matchReasons.slice(0, 4).map((tag) => (
              <span key={tag} style={{ padding: "5px 12px", borderRadius: 6, fontSize: 12, fontWeight: 500, background: TEAL_L, color: TEAL }}>
                {tag}
              </span>
            ))}
            {sel.remotePolicy && (
              <span style={{ padding: "5px 12px", borderRadius: 6, fontSize: 12, fontWeight: 500, background: "#EEFBF3", color: "#2A7A4A", textTransform: "capitalize" }}>
                {sel.remotePolicy}
              </span>
            )}
          </div>

          {/* AI Analysis */}
          <div style={{
            background: CARD, borderRadius: 12, padding: "20px 24px", marginBottom: 20,
            border: `1px solid ${BDR}`, borderLeft: `3px solid ${TEAL}`, boxShadow: SHADOW_S,
          }}>
            <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
              <div style={{ width: 34, height: 34, borderRadius: 8, flexShrink: 0, background: TEAL, display: "flex", alignItems: "center", justifyContent: "center", color: "white" }}>
                <IcSpark />
              </div>
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: TEAL, marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.07em" }}>
                  AI Analysis{sel.matchScore !== null ? ` — ${sel.matchScore}% Match` : ""}
                </div>
                <div style={{ fontSize: 13.5, color: MUT, lineHeight: 1.7 }}>
                  {buildAiText(sel)}
                </div>
              </div>
            </div>
          </div>

          {/* Description */}
          <div style={{ background: CARD, borderRadius: 12, padding: "24px 28px", border: `1px solid ${BDR}`, boxShadow: SHADOW_S, marginBottom: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: MUT, marginBottom: 14, textTransform: "uppercase", letterSpacing: "0.08em" }}>
              About the Role
            </div>
            <div style={{ fontSize: 14, color: MUT, lineHeight: 1.78, whiteSpace: "pre-line" }}>
              {sel.description}
            </div>
          </div>

          {/* Gaps */}
          <div style={{ background: CARD, borderRadius: 12, padding: "22px 24px", border: `1px solid ${BDR}`, boxShadow: SHADOW_S, marginBottom: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: MUT, marginBottom: 14, textTransform: "uppercase", letterSpacing: "0.08em" }}>
              Gaps to Address
            </div>
            {sel.gaps.length > 0 ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 10 }}>
                {sel.gaps.map((gap) => (
                  <div key={gap} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13.5, color: MUT }}>
                    <div style={{ width: 18, height: 18, borderRadius: 5, flexShrink: 0, marginTop: 2, background: TEAL_L, display: "flex", alignItems: "center", justifyContent: "center", color: TEAL }}>
                      <IcCheck />
                    </div>
                    <span style={{ lineHeight: 1.5 }}>{gap}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: 13.5, color: MUT }}>No significant gaps identified.</p>
            )}
          </div>

          {/* Match Breakdown */}
          {sel.matchScore !== null && (
            <div style={{ background: CARD, borderRadius: 12, padding: "22px 24px", border: `1px solid ${BDR}`, boxShadow: SHADOW }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: MUT, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                  Match Breakdown
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <MatchRing pct={sel.matchScore} size={30} color={matchColor(sel.matchScore)} strokeWidth={3} />
                  <span style={{ fontSize: 14, fontWeight: 700, color: matchColor(sel.matchScore) }}>
                    {sel.matchScore}% overall
                  </span>
                </div>
              </div>
              {selectedBreakdown ? (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12 }}>
                  {[
                    ["Skills alignment", selectedBreakdown.skills, TEAL],
                    ["Role fit", selectedBreakdown.role, RUST],
                    ["Seniority fit", selectedBreakdown.seniority, MUT],
                    ["Experience fit", selectedBreakdown.experience, TEAL],
                    ["Location fit", selectedBreakdown.location, RUST],
                    ["Language fit", selectedBreakdown.language, MUT],
                  ].map(([label, pct, color]) => (
                    <div key={label as string} style={{ padding: "14px 16px", borderRadius: 8, background: BG, border: `1px solid ${BDR}` }}>
                      <div style={{ fontSize: 11.5, color: MUT, marginBottom: 6, fontWeight: 500 }}>{label as string}</div>
                      <div style={{ fontFamily: SERIF, fontSize: 24, color: TEXT, letterSpacing: "-0.5px", fontWeight: 300 }}>
                        {pct === null ? "—" : `${pct}%`}
                      </div>
                      <div style={{ marginTop: 10, height: 3, borderRadius: 4, background: "rgba(24,20,14,0.07)" }}>
                        <div style={{ height: "100%", width: `${pct ?? 0}%`, background: color as string, borderRadius: 4 }} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: 13.5, color: MUT }}>Detailed scoring breakdown is unavailable for this job.</p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", background: BG }}>
          <div style={{ textAlign: "center", color: MUT }}>
            <div style={{ fontFamily: SERIF, fontSize: 22, fontStyle: "italic", marginBottom: 8 }}>Select a role</div>
            <div style={{ fontSize: 13 }}>Choose a job from the list to see details.</div>
          </div>
        </div>
      )}
    </div>
  );
}
