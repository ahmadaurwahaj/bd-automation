"use client";

interface FunnelStage {
  stage: string;
  count: number;
}

interface PipelineFunnelProps {
  funnel: FunnelStage[];
}

const STAGE_COLORS: Record<string, string> = {
  Evaluated: "var(--muted)",
  Applied:   "var(--accent)",
  Responded: "#00b890",
  Interview: "#00a07a",
  Offer:     "var(--positive)",
};

export function PipelineFunnel({ funnel }: PipelineFunnelProps) {
  const max = funnel[0]?.count || 1;

  return (
    <div className="border-2 p-4 lg:p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
      <p className="text-xs font-mono uppercase tracking-widest mb-4" style={{ color: "var(--muted)" }}>
        Pipeline Funnel
      </p>

      <div className="space-y-2">
        {funnel.map((stage, i) => {
          const pct = max > 0 ? (stage.count / max) * 100 : 0;
          const prev = i > 0 ? funnel[i - 1].count : null;
          const conv = prev && prev > 0 ? Math.round((stage.count / prev) * 100) : null;
          const color = STAGE_COLORS[stage.stage] ?? "var(--accent)";

          return (
            <div key={stage.stage}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>
                  {stage.stage}
                </span>
                <div className="flex items-center gap-2">
                  {conv !== null && (
                    <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>
                      {conv}%
                    </span>
                  )}
                  <span className="text-sm font-mono font-semibold" style={{ color: "var(--fg)" }}>
                    {stage.count}
                  </span>
                </div>
              </div>
              <div className="h-6 border-2 relative overflow-hidden" style={{ borderColor: "var(--border)", background: "var(--bg-2)" }}>
                <div
                  className="absolute inset-y-0 left-0 transition-all duration-700"
                  style={{ width: `${pct}%`, background: color, opacity: 0.85 }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {funnel[0]?.count === 0 && (
        <p className="text-xs font-mono mt-3" style={{ color: "var(--muted)" }}>
          No applications yet — evaluate your first offer to see the funnel.
        </p>
      )}
    </div>
  );
}
