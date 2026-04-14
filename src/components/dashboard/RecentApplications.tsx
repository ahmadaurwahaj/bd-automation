"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";

interface Application {
  id: string;
  company: string;
  role: string;
  score: number | null;
  status: string;
  date: string;
  reportPath: string | null;
  jobUrl: string | null;
}

const STATUS_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  Evaluated: { bg: "var(--surface-2)", text: "var(--muted)", border: "var(--border)" },
  Applied:   { bg: "rgba(0,201,160,0.1)", text: "var(--accent)", border: "var(--accent)" },
  Responded: { bg: "rgba(0,201,160,0.15)", text: "var(--accent)", border: "var(--accent)" },
  Interview: { bg: "rgba(0,224,122,0.15)", text: "#00a07a", border: "var(--positive)" },
  Offer:     { bg: "rgba(0,224,122,0.25)", text: "#007a50", border: "var(--positive)" },
  Rejected:  { bg: "rgba(255,69,96,0.1)", text: "var(--negative)", border: "var(--negative)" },
  Discarded: { bg: "var(--surface-2)", text: "var(--muted)", border: "var(--border)" },
  SKIP:      { bg: "var(--surface-2)", text: "var(--muted)", border: "var(--border)" },
};

function ScoreBadge({ score }: { score: number | null }) {
  if (score === null) return <span style={{ color: "var(--muted)" }} className="font-mono text-sm">—</span>;

  const color =
    score >= 4.5 ? "var(--positive)" :
    score >= 4.0 ? "var(--accent)" :
    score >= 3.5 ? "#e6a817" :
    "var(--negative)";

  const bg =
    score >= 4.5 ? "rgba(0,224,122,0.15)" :
    score >= 4.0 ? "rgba(0,201,160,0.12)" :
    score >= 3.5 ? "rgba(230,168,23,0.12)" :
    "rgba(255,69,96,0.1)";

  return (
    <span
      className="text-xs font-mono font-semibold px-2 py-0.5 border"
      style={{ color, background: bg, borderColor: color }}
    >
      {score.toFixed(1)}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const c = STATUS_COLORS[status] ?? STATUS_COLORS.Evaluated;
  return (
    <span
      className="text-xs font-mono px-2 py-0.5 border whitespace-nowrap"
      style={{ color: c.text, background: c.bg, borderColor: c.border }}
    >
      {status}
    </span>
  );
}

export function RecentApplications({ apps }: { apps: Application[] }) {
  if (apps.length === 0) {
    return (
      <div className="border-2 p-4 lg:p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: "var(--muted)" }}>
          Recent Applications
        </p>
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          No applications yet. Evaluate an offer to get started.
        </p>
      </div>
    );
  }

  return (
    <div className="border-2" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
      <div className="px-4 lg:px-5 py-3 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest" style={{ color: "var(--muted)" }}>
          Recent Applications
        </p>
      </div>

      {/* Desktop table */}
      <div className="hidden lg:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b-2" style={{ borderColor: "var(--border)" }}>
              {["Company", "Role", "Score", "Status", "Date", ""].map((h) => (
                <th
                  key={h}
                  className="text-left px-5 py-2 text-xs font-mono uppercase tracking-widest"
                  style={{ color: "var(--muted)", background: "var(--bg-2)" }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {apps.map((app, i) => (
              <tr
                key={app.id}
                className="border-b transition-colors"
                style={{ borderColor: "var(--border)", background: i % 2 === 0 ? "var(--surface)" : "var(--bg)" }}
              >
                <td className="px-5 py-3 font-semibold" style={{ color: "var(--fg)" }}>{app.company}</td>
                <td className="px-5 py-3" style={{ color: "var(--muted)" }}>{app.role}</td>
                <td className="px-5 py-3"><ScoreBadge score={app.score} /></td>
                <td className="px-5 py-3"><StatusBadge status={app.status} /></td>
                <td className="px-5 py-3 font-mono text-xs" style={{ color: "var(--muted)" }}>{app.date}</td>
                <td className="px-5 py-3">
                  <div className="flex gap-2">
                    {app.reportPath && (
                      <Link
                        href={`/reports/${encodeURIComponent(app.reportPath)}`}
                        className="text-xs font-mono border px-2 py-0.5 transition-colors"
                        style={{ borderColor: "var(--border)", color: "var(--muted)" }}
                        onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--accent)"; e.currentTarget.style.color = "var(--accent)"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
                      >
                        Report
                      </Link>
                    )}
                    {app.jobUrl && (
                      <a
                        href={app.jobUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-xs font-mono border px-2 py-0.5 transition-colors"
                        style={{ borderColor: "var(--border)", color: "var(--muted)" }}
                        onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--accent)"; e.currentTarget.style.color = "var(--accent)"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
                      >
                        <ExternalLink size={10} /> JD
                      </a>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile card list */}
      <div className="lg:hidden divide-y-2" style={{ borderColor: "var(--border)" }}>
        {apps.map((app) => (
          <div key={app.id} className="px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-sm truncate" style={{ color: "var(--fg)" }}>{app.company}</p>
              <p className="text-xs truncate mt-0.5" style={{ color: "var(--muted)" }}>{app.role}</p>
              <p className="text-xs font-mono mt-1" style={{ color: "var(--muted)" }}>{app.date}</p>
            </div>
            <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
              <ScoreBadge score={app.score} />
              <StatusBadge status={app.status} />
            </div>
          </div>
        ))}
      </div>

      <div className="px-4 lg:px-5 py-3 border-t-2" style={{ borderColor: "var(--border)" }}>
        <Link
          href="/tracker"
          className="text-xs font-mono transition-colors"
          style={{ color: "var(--accent)" }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "var(--accent-hover)")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "var(--accent)")}
        >
          View all applications →
        </Link>
      </div>
    </div>
  );
}
