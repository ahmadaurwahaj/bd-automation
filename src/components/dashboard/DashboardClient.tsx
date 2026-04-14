"use client";

import { useEffect, useState, useCallback } from "react";
import { KpiCards } from "./KpiCards";
import { PipelineFunnel } from "./PipelineFunnel";
import { RecentApplications } from "./RecentApplications";
import { QuickActions } from "./QuickActions";

interface DashboardStats {
  total: number;
  applied: number;
  interviews: number;
  offers: number;
  avgScore: number | null;
  funnel: { stage: string; count: number }[];
  recent: {
    id: string;
    company: string;
    role: string;
    score: number | null;
    status: string;
    date: string;
    reportPath: string | null;
    jobUrl: string | null;
  }[];
}

export function DashboardClient({ pipelineCount }: { pipelineCount: number }) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard/stats");
      if (res.ok) setStats(await res.json());
    } catch {
      // silently ignore
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial fetch + poll every 30s + refetch on window focus
  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 30_000);
    const onFocus = () => fetchStats();
    window.addEventListener("focus", onFocus);
    return () => { clearInterval(interval); window.removeEventListener("focus", onFocus); };
  }, [fetchStats]);

  return (
    <div className="space-y-4 lg:space-y-6">
      {/* KPI cards */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 border-2 animate-pulse" style={{ borderColor: "var(--border)" }}>
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className={[
                "p-4 lg:p-5 h-24",
                i % 2 === 0 ? "border-r-2" : "",
                i < 2 ? "border-b-2 lg:border-b-0" : "",
                i < 3 ? "lg:border-r-2" : "",
              ].join(" ")}
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}
            />
          ))}
        </div>
      ) : (
        <KpiCards
          total={stats?.total ?? 0}
          applied={stats?.applied ?? 0}
          interviews={stats?.interviews ?? 0}
          avgScore={stats?.avgScore ?? null}
        />
      )}

      {/* Quick actions */}
      <QuickActions pipelineCount={pipelineCount} />

      {/* Funnel + Recent (side by side on large screens) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
        <div className="lg:col-span-1">
          <PipelineFunnel funnel={stats?.funnel ?? [
            { stage: "Evaluated", count: 0 },
            { stage: "Applied",   count: 0 },
            { stage: "Responded", count: 0 },
            { stage: "Interview", count: 0 },
            { stage: "Offer",     count: 0 },
          ]} />
        </div>
        <div className="lg:col-span-2">
          <RecentApplications apps={stats?.recent ?? []} />
        </div>
      </div>
    </div>
  );
}
