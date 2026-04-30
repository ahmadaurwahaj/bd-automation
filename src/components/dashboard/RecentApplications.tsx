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
  jobUrl: string | null;
}

const STATUS_STYLES: Record<string, { bg: string; text: string }> = {
  Evaluated: { bg: "rgba(24,20,14,0.05)",   text: "var(--muted)"    },
  Applied:   { bg: "var(--accent-light)",    text: "var(--accent)"   },
  Responded: { bg: "var(--accent-light)",    text: "var(--accent)"   },
  Interview: { bg: "var(--positive-bg)",     text: "var(--positive)" },
  Offer:     { bg: "var(--positive-bg)",     text: "var(--positive)" },
  Rejected:  { bg: "var(--negative-bg)",     text: "var(--negative)" },
  Discarded: { bg: "rgba(24,20,14,0.05)",    text: "var(--muted)"    },
  SKIP:      { bg: "rgba(24,20,14,0.05)",    text: "var(--muted)"    },
};

function ScoreBadge({ score }: { score: number | null }) {
  if (score === null) return <span style={{ color: "var(--muted)", fontSize: 13 }}>—</span>;

  const color =
    score >= 4.5 ? "var(--positive)" :
    score >= 4.0 ? "var(--accent)" :
    score >= 3.5 ? "#7C5E2A" :
    "var(--negative)";

  const bg =
    score >= 4.5 ? "var(--positive-bg)" :
    score >= 4.0 ? "var(--accent-light)" :
    score >= 3.5 ? "#FBF0E9" :
    "var(--negative-bg)";

  return (
    <span style={{
      fontSize: 12, fontWeight: 700, padding: "3px 8px",
      borderRadius: 5, background: bg, color,
    }}>
      {score.toFixed(1)}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const c = STATUS_STYLES[status] ?? STATUS_STYLES.Evaluated;
  return (
    <span style={{
      fontSize: 11, fontWeight: 600, padding: "3px 8px",
      borderRadius: 5, background: c.bg, color: c.text, whiteSpace: "nowrap",
    }}>
      {status}
    </span>
  );
}

export function RecentApplications({ apps }: { apps: Application[] }) {
  if (apps.length === 0) {
    return (
      <div style={{
        background: "var(--surface)", border: "1px solid var(--border)",
        borderRadius: 12, padding: "24px 26px", boxShadow: "var(--shadow)",
      }}>
        <p className="text-xs uppercase tracking-widest mb-3" style={{ color: "var(--muted)", fontWeight: 600 }}>
          Recent Applications
        </p>
        <p style={{ fontSize: 13.5, color: "var(--muted)" }}>
          No applications yet. Add a job and craft a tailored CV to get started.
        </p>
      </div>
    );
  }

  return (
    <div style={{
      background: "var(--surface)", border: "1px solid var(--border)",
      borderRadius: 12, boxShadow: "var(--shadow)", overflow: "hidden",
    }}>
      <div style={{ padding: "20px 26px 16px", borderBottom: "1px solid var(--border)" }}>
        <p className="text-xs uppercase tracking-widest" style={{ color: "var(--muted)", fontWeight: 600 }}>
          Recent Applications
        </p>
      </div>

      {/* Desktop table */}
      <div className="hidden lg:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: "1px solid var(--border)" }}>
              {["Company", "Role", "Score", "Status", "Date", ""].map((h) => (
                <th
                  key={h}
                  className="text-left px-5 py-2 text-xs uppercase tracking-widest"
                  style={{ color: "var(--muted)", background: "var(--bg)", fontWeight: 600 }}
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
                style={{
                  borderBottom: "1px solid var(--border)",
                  background: i % 2 === 0 ? "var(--surface)" : "var(--bg)",
                }}
              >
                <td className="px-5 py-3 font-semibold" style={{ color: "var(--fg)" }}>{app.company}</td>
                <td className="px-5 py-3" style={{ color: "var(--muted)" }}>{app.role}</td>
                <td className="px-5 py-3"><ScoreBadge score={app.score} /></td>
                <td className="px-5 py-3"><StatusBadge status={app.status} /></td>
                <td className="px-5 py-3 font-mono text-xs" style={{ color: "var(--muted)" }}>{app.date}</td>
                <td className="px-5 py-3">
                  {app.jobUrl && (
                    <a
                      href={app.jobUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs"
                      style={{
                        border: "1px solid var(--border)", borderRadius: 5,
                        padding: "3px 8px", color: "var(--muted)", textDecoration: "none",
                        transition: "color 0.15s, border-color 0.15s",
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--accent)"; e.currentTarget.style.color = "var(--accent)"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
                    >
                      <ExternalLink size={10} /> JD
                    </a>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile card list */}
      <div className="lg:hidden">
        {apps.map((app) => (
          <div key={app.id} className="px-4 py-3 flex items-center justify-between gap-3" style={{ borderBottom: "1px solid var(--border)" }}>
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

      <div style={{ padding: "14px 26px", borderTop: "1px solid var(--border)" }}>
        <Link
          href="/jobs"
          style={{ fontSize: 12, fontWeight: 500, color: "var(--accent)", textDecoration: "none" }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "var(--accent-hover)")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "var(--accent)")}
        >
          View all jobs →
        </Link>
      </div>
    </div>
  );
}
