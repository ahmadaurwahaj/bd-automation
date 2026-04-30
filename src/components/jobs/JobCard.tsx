"use client";

import { useRouter } from "next/navigation";
import { CheckCircle2, AlertTriangle, ExternalLink } from "lucide-react";
import { DeleteJobButton } from "./DeleteJobButton";

const STATUS_COLOR: Record<string, string> = {
  NOT_APPLIED:          "var(--muted)",
  CV_READY:             "var(--accent)",
  APPLYING:             "var(--accent)",
  PENDING_CONFIRMATION: "var(--accent)",
  APPLIED:              "var(--positive)",
  INTERVIEW:            "var(--positive)",
  OFFER:                "var(--positive)",
  REJECTED:             "var(--negative)",
  WITHDRAWN:            "var(--muted)",
};

const STATUS_LABEL: Record<string, string> = {
  NOT_APPLIED:          "Not Applied",
  CV_READY:             "CV Ready",
  APPLYING:             "Applying",
  PENDING_CONFIRMATION: "Pending",
  APPLIED:              "Applied",
  INTERVIEW:            "Interview",
  OFFER:                "Offer",
  REJECTED:             "Rejected",
  WITHDRAWN:            "Withdrawn",
};

const CURRENCY_SYMBOL: Record<string, string> = {
  EUR: "€", USD: "$", GBP: "£", CHF: "CHF ", SEK: "kr", DKK: "kr",
};

function formatSalary(min: number | null, max: number | null, currency: string | null) {
  const sym = CURRENCY_SYMBOL[currency ?? "EUR"] ?? (currency + " ");
  const fmt = (n: number) => sym + n.toLocaleString("en-US");
  if (min && max) return `${fmt(min)} – ${fmt(max)}`;
  if (min) return `from ${fmt(min)}`;
  if (max) return `up to ${fmt(max)}`;
  return null;
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export interface JobCardProps {
  id: string;
  title: string;
  company: string;
  companyType: string | null;
  location: string | null;
  remotePolicy: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  matchScore: number | null;
  matchReasons: string[];
  gaps: string[];
  status: string;
  source: string;
  postedAt: Date | null;
  applicationUrl: string;
  hasTailoredCV: boolean;
}

export function JobCard({
  id, title, company, companyType, location, remotePolicy,
  salaryMin, salaryMax, salaryCurrency, matchScore, matchReasons,
  gaps, status, source, postedAt, applicationUrl, hasTailoredCV,
}: JobCardProps) {
  const router = useRouter();
  const statusColor = STATUS_COLOR[status] ?? "var(--muted)";
  const statusLabel = STATUS_LABEL[status] ?? status;
  const salary = formatSalary(salaryMin, salaryMax, salaryCurrency);

  const tags: { label: string; color: string }[] = [];
  if (remotePolicy) tags.push({ label: capitalize(remotePolicy), color: "var(--accent)" });
  if (companyType && companyType !== "other") tags.push({ label: capitalize(companyType), color: "var(--muted)" });
  if (postedAt) tags.push({
    label: `Posted ${new Date(postedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`,
    color: "var(--muted)",
  });

  const shownMatches = matchReasons.slice(0, 4);
  const shownGaps = gaps.slice(0, 2);

  return (
    <div
      role="article"
      onClick={() => router.push(`/jobs/${id}`)}
      className="border-2 p-5 cursor-pointer job-card-link"
      style={{ background: "var(--surface)" }}
    >
      {/* ── Top row: title + match score ── */}
      <div className="flex items-start gap-4 mb-3">
        <div className="flex-1 min-w-0">
          <h2 className="text-base font-semibold tracking-tight leading-snug" style={{ color: "var(--fg)" }}>
            {title}
          </h2>
          <p className="text-sm font-semibold mt-0.5" style={{ color: "var(--accent)" }}>{company}</p>
        </div>

        {matchScore !== null && (
          <div
            className="flex-shrink-0 flex flex-col items-center justify-center border-2 px-3 py-2 min-w-[56px]"
            style={{
              borderColor: matchScore >= 80 ? "var(--positive)" : "var(--accent)",
              background: "var(--surface)",
            }}
          >
            <span
              className="text-2xl font-semibold font-mono leading-none"
              style={{ color: matchScore >= 80 ? "var(--positive)" : "var(--accent)" }}
            >
              {matchScore}
            </span>
            <span className="text-xs font-mono mt-0.5" style={{ color: "var(--muted)" }}>match</span>
          </div>
        )}
      </div>

      {/* ── Tags row ── */}
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {tags.map((t) => (
            <span
              key={t.label}
              className="text-xs font-mono px-2 py-0.5 border"
              style={{ color: t.color, borderColor: t.color }}
            >
              {t.label}
            </span>
          ))}
          {hasTailoredCV && (
            <span
              className="text-xs font-mono px-2 py-0.5 border"
              style={{ color: "var(--positive)", borderColor: "var(--positive)" }}
            >
              CV Ready
            </span>
          )}
        </div>
      )}

      {/* ── Location + salary ── */}
      {(location || salary) && (
        <p className="text-sm font-mono mb-3" style={{ color: "var(--muted)" }}>
          {location && <span>{location}</span>}
          {location && salary && <span className="mx-2" style={{ color: "var(--border-strong)" }}>·</span>}
          {salary && <span>{salary}</span>}
        </p>
      )}

      {/* ── Matches ── */}
      {shownMatches.length > 0 && (
        <div className="mb-2">
          <p className="text-xs font-mono uppercase tracking-widest mb-1.5" style={{ color: "var(--muted)" }}>
            Matches
          </p>
          <ul className="space-y-1">
            {shownMatches.map((r, i) => (
              <li key={i} className="flex items-start gap-2 text-sm" style={{ color: "var(--fg)" }}>
                <CheckCircle2 size={14} className="flex-shrink-0 mt-0.5" style={{ color: "var(--positive)" }} />
                {r}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* ── Gaps ── */}
      {shownGaps.length > 0 && (
        <ul className="space-y-1 mb-2">
          {shownGaps.map((g, i) => (
            <li key={i} className="flex items-start gap-2 text-sm" style={{ color: "var(--muted)" }}>
              <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" style={{ color: "var(--accent)" }} />
              {g}
            </li>
          ))}
        </ul>
      )}

      {/* ── Footer ── */}
      <div
        className="flex items-center justify-between gap-4 mt-4 pt-4 border-t-2"
        style={{ borderColor: "var(--border)" }}
      >
        {/* Source + date */}
        <div className="flex items-center gap-2 text-xs font-mono" style={{ color: "var(--muted)" }}>
          <span className="uppercase tracking-widest">{source}</span>
          {postedAt && (
            <>
              <span>·</span>
              <span>{new Date(postedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>
            </>
          )}
        </div>

        {/* Status + Apply + Delete */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <span
            className="text-xs font-mono px-2 py-1 border"
            style={{ color: statusColor, borderColor: statusColor }}
          >
            {statusLabel}
          </span>
          <a
            href={applicationUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1 text-xs font-mono px-3 py-1 border-2 transition-colors"
            style={{ borderColor: "var(--border-strong)", color: "var(--fg)", background: "var(--surface)" }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = "var(--accent)";
              e.currentTarget.style.color = "var(--accent)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = "var(--border-strong)";
              e.currentTarget.style.color = "var(--fg)";
            }}
          >
            Apply <ExternalLink size={11} />
          </a>
          <DeleteJobButton jobId={id} variant="icon" />
        </div>
      </div>
    </div>
  );
}
