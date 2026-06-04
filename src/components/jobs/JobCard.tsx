"use client";

import { useRouter } from "next/navigation";
import { CheckCircle2, AlertTriangle, ExternalLink, MapPin, Clock } from "lucide-react";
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

const STATUS_BG: Record<string, string> = {
  NOT_APPLIED:          "rgba(24,20,14,0.05)",
  CV_READY:             "var(--accent-light)",
  APPLYING:             "var(--accent-light)",
  PENDING_CONFIRMATION: "var(--accent-light)",
  APPLIED:              "var(--positive-bg)",
  INTERVIEW:            "var(--positive-bg)",
  OFFER:                "var(--positive-bg)",
  REJECTED:             "var(--negative-bg)",
  WITHDRAWN:            "rgba(24,20,14,0.05)",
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

function salaryPeriodSuffix(period: string | null) {
  if (period === "monthly") return " / mo";
  if (period === "hourly") return " / hr";
  if (period === "annual") return " / yr";
  return "";
}

function formatSalary(min: number | null, max: number | null, currency: string | null, period: string | null) {
  const sym = CURRENCY_SYMBOL[currency ?? "EUR"] ?? (currency + " ");
  const fmt = (n: number) => sym + n.toLocaleString("en-US");
  const suffix = salaryPeriodSuffix(period);
  if (min && max) return `${fmt(min)} – ${fmt(max)}${suffix}`;
  if (min) return `from ${fmt(min)}${suffix}`;
  if (max) return `up to ${fmt(max)}${suffix}`;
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
  salaryPeriod: string | null;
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
  salaryMin, salaryMax, salaryCurrency, salaryPeriod, matchScore, matchReasons,
  gaps, status, source, postedAt, applicationUrl, hasTailoredCV,
}: JobCardProps) {
  const router = useRouter();
  const statusColor = STATUS_COLOR[status] ?? "var(--muted)";
  const statusBg = STATUS_BG[status] ?? "rgba(24,20,14,0.05)";
  const statusLabel = STATUS_LABEL[status] ?? status;
  const salary = formatSalary(salaryMin, salaryMax, salaryCurrency, salaryPeriod);

  const tags: { label: string; color: string; bg: string }[] = [];
  if (remotePolicy) tags.push({ label: capitalize(remotePolicy), color: "var(--accent)", bg: "var(--accent-light)" });
  if (companyType && companyType !== "other") tags.push({ label: capitalize(companyType), color: "var(--muted)", bg: "rgba(24,20,14,0.05)" });
  if (postedAt) tags.push({
    label: `Posted ${new Date(postedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`,
    color: "var(--muted)", bg: "rgba(24,20,14,0.05)",
  });

  const shownMatches = matchReasons.slice(0, 4);
  const shownGaps = gaps.slice(0, 2);

  return (
    <div
      role="article"
      onClick={() => router.push(`/jobs/${id}`)}
      className="cursor-pointer job-card-link"
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        padding: "20px 22px",
        boxShadow: "var(--shadow-sm)",
        transition: "box-shadow 0.15s, border-color 0.15s",
      }}
    >
      {/* ── Top row: title + match score ── */}
      <div className="flex items-start gap-4 mb-3">
        <div className="flex-1 min-w-0">
          <h2 style={{ fontSize: 15, fontWeight: 600, color: "var(--fg)", lineHeight: 1.3, marginBottom: 3 }}>
            {title}
          </h2>
          <p style={{ fontSize: 13, fontWeight: 600, color: "var(--accent)" }}>{company}</p>
        </div>

        {matchScore !== null && (
          <div style={{
            flexShrink: 0, display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center",
            borderRadius: 8, padding: "8px 14px", minWidth: 56,
            background: matchScore >= 90 ? "var(--accent-light)" : "var(--cta-light)",
          }}>
            <span style={{
              fontSize: 22, fontWeight: 700, lineHeight: 1,
              color: matchScore >= 90 ? "var(--accent)" : "var(--cta)",
            }}>
              {matchScore}
            </span>
            <span style={{ fontSize: 10, color: "var(--muted)", marginTop: 2 }}>match</span>
          </div>
        )}
      </div>

      {/* ── Tags row ── */}
      {(tags.length > 0 || hasTailoredCV) && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {tags.map((t) => (
            <span
              key={t.label}
              style={{
                fontSize: 11.5, fontWeight: 500, padding: "3px 8px",
                borderRadius: 5, background: t.bg, color: t.color,
              }}
            >
              {t.label}
            </span>
          ))}
          {hasTailoredCV && (
            <span style={{
              fontSize: 11.5, fontWeight: 600, padding: "3px 8px",
              borderRadius: 5, background: "var(--positive-bg)", color: "var(--positive)",
            }}>
              CV Ready
            </span>
          )}
        </div>
      )}

      {/* ── Location + salary ── */}
      {(location || salary) && (
        <div className="flex items-center gap-3 mb-3">
          {location && (
            <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--muted)" }}>
              <MapPin size={11} /> {location}
            </span>
          )}
          {salary && (
            <span style={{ fontSize: 12, color: "var(--muted)" }}>{salary}</span>
          )}
        </div>
      )}

      {/* ── Matches ── */}
      {shownMatches.length > 0 && (
        <div className="mb-2">
          <p style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>
            Matches
          </p>
          <ul className="space-y-1">
            {shownMatches.map((r, i) => (
              <li key={i} className="flex items-start gap-2" style={{ fontSize: 13, color: "var(--fg)" }}>
                <CheckCircle2 size={13} className="flex-shrink-0 mt-0.5" style={{ color: "var(--positive)" }} />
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
            <li key={i} className="flex items-start gap-2" style={{ fontSize: 13, color: "var(--muted)" }}>
              <AlertTriangle size={13} className="flex-shrink-0 mt-0.5" style={{ color: "var(--cta)" }} />
              {g}
            </li>
          ))}
        </ul>
      )}

      {/* ── Footer ── */}
      <div
        className="flex items-center justify-between gap-4 mt-4 pt-4"
        style={{ borderTop: "1px solid var(--border)" }}
      >
        {/* Source + date */}
        <div className="flex items-center gap-2" style={{ fontSize: 11.5, color: "var(--muted)" }}>
          <span style={{ textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 500 }}>{source}</span>
          {postedAt && (
            <>
              <span>·</span>
              <span style={{ display: "flex", alignItems: "center", gap: 3 }}>
                <Clock size={10} />
                {new Date(postedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
              </span>
            </>
          )}
        </div>

        {/* Status + Apply + Delete */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <span style={{
            fontSize: 11.5, fontWeight: 600, padding: "3px 8px",
            borderRadius: 5, background: statusBg, color: statusColor,
          }}>
            {statusLabel}
          </span>
          <a
            href={applicationUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1"
            style={{
              fontSize: 12, fontWeight: 500, padding: "4px 10px",
              borderRadius: 6, border: "1px solid var(--border)",
              color: "var(--muted)", background: "transparent",
              textDecoration: "none", transition: "all 0.15s",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = "rgba(27,74,92,0.3)"; e.currentTarget.style.color = "var(--accent)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
          >
            Apply <ExternalLink size={11} />
          </a>
          <DeleteJobButton jobId={id} variant="icon" />
        </div>
      </div>
    </div>
  );
}
