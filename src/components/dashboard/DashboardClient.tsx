"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { MatchRing } from "@/components/shared/MatchRing";

/* ── icons (inline SVG to match HTML exactly) ──────────── */
const IcTrend = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/>
    <polyline points="17 6 23 6 23 12"/>
  </svg>
);
const IcSpark = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5z"/>
    <path d="M19 15l.6 1.8 1.8.6-1.8.6L19 20l-.6-1.8-1.8-.6 1.8-.6z"/>
  </svg>
);
const IcArrow = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="5" y1="12" x2="19" y2="12"/>
    <polyline points="12 5 19 12 12 19"/>
  </svg>
);
const IcClock = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/>
    <polyline points="12 6 12 12 16 14"/>
  </svg>
);
const IcBell = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
    <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
  </svg>
);

/* ── colour constants (match HTML exactly) ─────────────── */
const TEAL   = "#1B4A5C";
const TEAL_L = "#EBF3F6";
const RUST   = "#BF5B27";
const RUST_L = "#FBF0E9";
const TEXT   = "#18140E";
const MUT    = "#8A7D6B";
const BDR    = "rgba(24,20,14,0.08)";
const CARD   = "#FFFFFF";
const SHADOW  = "0 1px 4px rgba(24,20,14,0.04), 0 6px 24px rgba(24,20,14,0.06)";
const SHADOW_S = "0 1px 3px rgba(24,20,14,0.05), 0 4px 12px rgba(24,20,14,0.05)";
const SERIF  = "var(--font-cormorant), Georgia, serif";

/* ── types ─────────────────────────────────────────────── */
interface ActivityItem {
  id: string;
  text: string;
  role: string;
  company: string;
  time: string;
  match: number | null;
}
interface InterviewJob {
  id: string;
  role: string;
  company: string;
  match: number | null;
  status: string;
}
interface FunnelStage {
  stage: string;
  count: number;
  pct: number;
}
interface DashboardStats {
  total: number;
  applied: number;
  interviews: number;
  offers: number;
  avgScore: number | null;
  funnel: FunnelStage[];
  activity: ActivityItem[];
  interviewJobs: InterviewJob[];
  topMatch: { role: string; company: string; match: number | null } | null;
}

const FUNNEL_COLORS = ["#1B4A5C", "#3B7A8C", "#8A7D6B", "#BF5B27", "#C4B9A8"];

export function DashboardClient() {
  const [stats, setStats] = useState<DashboardStats | null>(null);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard/stats");
      if (res.ok) setStats(await res.json());
    } catch { /* silent */ }
  }, []);

  useEffect(() => {
    fetchStats();
    const iv = setInterval(fetchStats, 30_000);
    const onFocus = () => fetchStats();
    window.addEventListener("focus", onFocus);
    return () => { clearInterval(iv); window.removeEventListener("focus", onFocus); };
  }, [fetchStats]);

  const now = new Date();
  const greeting =
    now.getHours() < 12 ? "morning" : now.getHours() < 17 ? "afternoon" : "evening";
  const dateStr = now.toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", year: "numeric",
  });

  const kpiStats = [
    { label: "Applications", value: stats ? String(stats.total)    : "—", delta: "+tracked",        color: TEAL },
    { label: "Roles Applied", value: stats ? String(stats.applied)  : "—", delta: "submitted",       color: RUST },
    { label: "AI Match Avg",  value: stats?.avgScore != null ? `${stats.avgScore}%` : "—", delta: "avg score", color: TEAL },
    { label: "Interviews",    value: stats ? String(stats.interviews): "—", delta: "scheduled",       color: MUT  },
  ];

  const topMatch = stats?.topMatch ?? null;
  const funnel   = stats?.funnel   ?? [];
  const activity = stats?.activity ?? [];
  const interviewJobs = stats?.interviewJobs ?? [];

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "36px 44px", background: "#F4F0E8" }}>

      {/* ── Header ─────────────────────────────────────── */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 36 }}>
        <div>
          <p style={{ fontSize: 12, fontWeight: 500, color: MUT, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>
            {dateStr}
          </p>
          <h1 style={{ fontFamily: SERIF, fontSize: 34, fontWeight: 400, color: TEXT, letterSpacing: "-0.5px", lineHeight: 1.1, fontStyle: "italic" }}>
            Good {greeting},{" "}
            <span style={{ fontStyle: "normal", fontWeight: 600 }}>
              {/* name placeholder — server sets it via page.tsx greeting */}
              your pipeline awaits.
            </span>
          </h1>
          <p style={{ fontSize: 13.5, color: MUT, marginTop: 7 }}>
            {stats
              ? `${stats.total} job${stats.total !== 1 ? "s" : ""} tracked · ${stats.applied} applied`
              : "Loading your pipeline…"}
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {/* Bell */}
          <Link href="/followups" style={{
            width: 38, height: 38, borderRadius: 8, border: `1px solid ${BDR}`,
            background: CARD, cursor: "pointer", display: "flex", alignItems: "center",
            justifyContent: "center", color: MUT, position: "relative",
            boxShadow: SHADOW_S, textDecoration: "none",
          }}>
            <IcBell />
          </Link>
          {/* View Matches / Jobs CTA */}
          <Link href="/jobs" style={{
            display: "flex", alignItems: "center", gap: 7, padding: "9px 20px", borderRadius: 8,
            background: RUST, color: "white", fontSize: 13, fontWeight: 600,
            boxShadow: "0 2px 8px rgba(191,91,39,0.28)", textDecoration: "none",
          }}>
            <IcSpark /> View Jobs
          </Link>
        </div>
      </div>

      {/* ── Stats row — editorial, no cards ────────────── */}
      <div style={{ display: "flex", marginBottom: 36, paddingBottom: 36, borderBottom: `1px solid ${BDR}` }}>
        {kpiStats.map((s, i) => (
          <div key={s.label} style={{
            flex: 1,
            paddingRight: i < 3 ? 40 : 0,
            marginRight:  i < 3 ? 40 : 0,
            borderRight:  i < 3 ? `1px solid ${BDR}` : "none",
          }}>
            <div style={{ fontFamily: SERIF, fontSize: 48, fontWeight: 300, color: TEXT, letterSpacing: "-2px", lineHeight: 1 }}>
              {s.value}
            </div>
            <div style={{ fontSize: 11, fontWeight: 600, color: MUT, marginTop: 8, textTransform: "uppercase", letterSpacing: "0.09em" }}>
              {s.label}
            </div>
            <div style={{ fontSize: 12, color: s.color, fontWeight: 500, marginTop: 4, display: "flex", alignItems: "center", gap: 4 }}>
              <IcTrend /> {s.delta}
            </div>
          </div>
        ))}
      </div>

      {/* ── AI Insight strip ────────────────────────────── */}
      <div style={{
        background: CARD, borderRadius: 12, padding: "18px 24px", marginBottom: 24,
        border: `1px solid ${BDR}`, boxShadow: SHADOW_S,
        display: "flex", alignItems: "center", justifyContent: "space-between",
        borderLeft: `3px solid ${TEAL}`,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: TEAL, display: "flex", alignItems: "center", justifyContent: "center", color: "white", flexShrink: 0 }}>
            <IcSpark />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 14, color: TEXT }}>
              {topMatch
                ? `Top match: ${topMatch.role} at ${topMatch.company}${topMatch.match != null ? ` — ${topMatch.match}% compatibility` : ""}`
                : "Add jobs to see your AI match insights"}
            </div>
            <div style={{ fontSize: 12.5, color: MUT, marginTop: 2 }}>
              {topMatch
                ? `Apply your tailored CV for the best chance of success`
                : "Import jobs from the Jobs page to get started"}
            </div>
          </div>
        </div>
        <Link href="/jobs" style={{
          padding: "8px 18px", borderRadius: 7, border: `1px solid ${TEAL}`, cursor: "pointer",
          background: "transparent", color: TEAL, fontSize: 12.5, fontWeight: 600, flexShrink: 0,
          display: "flex", alignItems: "center", gap: 6, textDecoration: "none",
        }}>
          Review <IcArrow />
        </Link>
      </div>

      {/* ── Main grid ───────────────────────────────────── */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 316px", gap: 20 }}>

        {/* ── Left column ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

          {/* Application Pipeline */}
          <div style={{ background: CARD, borderRadius: 12, padding: "24px 26px", border: `1px solid ${BDR}`, boxShadow: SHADOW }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: TEXT }}>Application Pipeline</span>
              <span style={{ fontSize: 12, color: MUT }}>{stats?.total ?? 0} total</span>
            </div>
            {funnel.length > 0 ? (
              <div style={{ display: "flex", gap: 0 }}>
                {funnel.map((p, i) => (
                  <div key={p.stage} style={{ flex: 1 }}>
                    <div style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 300, color: TEXT, letterSpacing: "-0.5px" }}>
                      {p.count}
                    </div>
                    <div style={{ margin: "8px 0", position: "relative" }}>
                      <div style={{
                        height: 5, background: "rgba(24,20,14,0.07)",
                        borderRadius: i === 0 ? "4px 0 0 4px" : i === funnel.length - 1 ? "0 4px 4px 0" : 0,
                      }} />
                      <div style={{
                        position: "absolute", inset: 0,
                        width: `${Math.max(p.pct, p.count > 0 ? 8 : 0)}%`,
                        background: FUNNEL_COLORS[i] ?? MUT,
                        borderRadius: i === 0 ? "4px 0 0 4px" : i === funnel.length - 1 ? "0 4px 4px 0" : 0,
                      }} />
                    </div>
                    <div style={{ fontSize: 11, color: MUT, fontWeight: 500 }}>{p.stage}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: 13, color: MUT }}>No job data yet. Import jobs to see your pipeline.</p>
            )}
          </div>

          {/* Recent AI Activity */}
          <div style={{ background: CARD, borderRadius: 12, border: `1px solid ${BDR}`, boxShadow: SHADOW, overflow: "hidden" }}>
            <div style={{ padding: "20px 26px 16px", borderBottom: `1px solid ${BDR}` }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: TEXT }}>Recent Activity</span>
            </div>
            {activity.length > 0 ? activity.map((a, i) => (
              <Link key={a.id} href={`/jobs/${a.id}`} style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                padding: "14px 26px",
                borderBottom: i < activity.length - 1 ? `1px solid ${BDR}` : "none",
                textDecoration: "none", transition: "background 0.12s",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#F9F7F3")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{ width: 34, height: 34, borderRadius: 8, flexShrink: 0, background: TEAL_L, display: "flex", alignItems: "center", justifyContent: "center", color: TEAL }}>
                    <IcSpark />
                  </div>
                  <div>
                    <div style={{ fontSize: 13, color: MUT }}>
                      {a.text} <span style={{ color: TEXT, fontWeight: 600 }}>{a.role}</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: MUT, marginTop: 2 }}>
                      {a.company} · {a.time}
                    </div>
                  </div>
                </div>
                {a.match != null && (
                  <span style={{
                    padding: "4px 10px", borderRadius: 6, fontSize: 12, fontWeight: 700, flexShrink: 0,
                    background: a.match >= 90 ? TEAL_L : RUST_L,
                    color:      a.match >= 90 ? TEAL   : RUST,
                  }}>
                    {a.match}%
                  </span>
                )}
              </Link>
            )) : (
              <div style={{ padding: "28px 26px" }}>
                <p style={{ fontSize: 13, color: MUT }}>
                  No activity yet.{" "}
                  <Link href="/jobs" style={{ color: TEAL, fontWeight: 600, textDecoration: "none" }}>Add your first job →</Link>
                </p>
              </div>
            )}
          </div>
        </div>

        {/* ── Right column ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

          {/* Upcoming Interviews */}
          <div style={{ background: CARD, borderRadius: 12, border: `1px solid ${BDR}`, boxShadow: SHADOW, overflow: "hidden" }}>
            <div style={{ padding: "20px 22px 16px", borderBottom: `1px solid ${BDR}` }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: TEXT }}>Upcoming Interviews</span>
            </div>
            {interviewJobs.length > 0 ? interviewJobs.map((iv, i) => (
              <Link key={iv.id} href={`/jobs/${iv.id}`} style={{
                display: "block", padding: "15px 22px",
                borderBottom: i < interviewJobs.length - 1 ? `1px solid ${BDR}` : "none",
                textDecoration: "none", transition: "background 0.12s",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#F9F7F3")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: TEXT }}>{iv.role}</div>
                    <div style={{ fontSize: 11.5, color: MUT, marginTop: 2 }}>{iv.company}</div>
                  </div>
                  <span style={{ fontSize: 10.5, fontWeight: 600, padding: "3px 8px", borderRadius: 5, background: TEAL_L, color: TEAL, flexShrink: 0 }}>
                    {iv.status === "OFFER" ? "Offer" : "Interview"}
                  </span>
                </div>
                <div style={{ display: "flex", gap: 12, marginTop: 9, fontSize: 11.5, color: MUT, alignItems: "center" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 3 }}><IcClock /> Scheduled</span>
                  {iv.match != null && <span style={{ marginLeft: "auto", fontWeight: 600, color: TEAL }}>{iv.match}% match</span>}
                </div>
              </Link>
            )) : (
              <div style={{ padding: "24px 22px" }}>
                <p style={{ fontSize: 13, color: MUT }}>No interviews scheduled yet.</p>
                <p style={{ fontSize: 12, color: MUT, marginTop: 4 }}>Jobs with Interview status will appear here.</p>
              </div>
            )}
          </div>

          {/* AI Profile Score */}
          <div style={{ background: CARD, borderRadius: 12, padding: "22px", border: `1px solid ${BDR}`, boxShadow: SHADOW }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: TEXT, marginBottom: 18 }}>
              AI Profile Score
            </div>
            {(() => {
              const score = stats?.avgScore ?? 0;
              const pct   = score; // already 0-100
              const label = pct >= 90 ? "Excellent" : pct >= 75 ? "Strong" : pct >= 60 ? "Good" : pct > 0 ? "Building" : "—";
              const scoreBreakdown = [
                { label: "Match avg",    val: stats?.avgScore ?? 0 },
                { label: "Applied rate", val: stats?.total ? Math.round((stats.applied / stats.total) * 100) : 0 },
                { label: "Interviews",   val: stats?.applied ? Math.round((stats.interviews / stats.applied) * 100) : 0 },
              ];
              return (
                <>
                  <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 20 }}>
                    <div style={{ position: "relative", flexShrink: 0 }}>
                      <MatchRing pct={pct} size={72} color={TEAL} strokeWidth={5} />
                      <div style={{
                        position: "absolute", inset: 0, display: "flex", alignItems: "center",
                        justifyContent: "center", fontFamily: SERIF, fontSize: 22, fontWeight: 500, color: TEAL,
                      }}>
                        {pct > 0 ? pct : "—"}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontFamily: SERIF, fontSize: 24, color: TEXT, letterSpacing: "-0.3px", fontStyle: "italic" }}>
                        {label}
                      </div>
                      <div style={{ fontSize: 12, color: MUT, marginTop: 3, lineHeight: 1.5 }}>
                        Based on your tracked jobs
                      </div>
                      {stats?.total === 0 && (
                        <div style={{ fontSize: 12, color: RUST, fontWeight: 500, marginTop: 6 }}>
                          Add jobs to build your score
                        </div>
                      )}
                    </div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {scoreBreakdown.map(({ label: l, val }) => (
                      <div key={l}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: MUT, marginBottom: 5 }}>
                          <span>{l}</span>
                          <span style={{ fontWeight: 600, color: TEXT }}>{val}%</span>
                        </div>
                        <div style={{ height: 3, background: "rgba(24,20,14,0.07)", borderRadius: 4, overflow: "hidden" }}>
                          <div style={{ height: "100%", width: `${val}%`, background: TEAL, borderRadius: 4 }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()}
          </div>

        </div>
      </div>
    </div>
  );
}
