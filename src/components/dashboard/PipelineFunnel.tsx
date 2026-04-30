"use client";

interface FunnelStage {
  stage: string;
  count: number;
}

interface PipelineFunnelProps {
  funnel: FunnelStage[];
}

const STAGE_COLORS: Record<string, string> = {
  Tracked:   "var(--muted)",
  "CV Ready": "var(--accent)",
  Applied:   "#3B7A8C",
  Interview: "var(--cta)",
  Offer:     "var(--positive)",
};

export function PipelineFunnel({ funnel }: PipelineFunnelProps) {
  const max = funnel[0]?.count || 1;

  return (
    <div
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        padding: "24px 26px",
        boxShadow: "var(--shadow)",
      }}
    >
      <p className="text-xs uppercase tracking-widest mb-6" style={{ color: "var(--muted)", fontWeight: 600 }}>
        Pipeline Funnel
      </p>

      <div className="space-y-4">
        {funnel.map((stage, i) => {
          const pct = max > 0 ? (stage.count / max) * 100 : 0;
          const prev = i > 0 ? funnel[i - 1].count : null;
          const conv = prev && prev > 0 ? Math.round((stage.count / prev) * 100) : null;
          const color = STAGE_COLORS[stage.stage] ?? "var(--accent)";

          return (
            <div key={stage.stage}>
              <div className="flex items-center justify-between mb-1.5">
                <span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 500 }}>
                  {stage.stage}
                </span>
                <div className="flex items-center gap-2">
                  {conv !== null && (
                    <span style={{ fontSize: 11, color: "var(--muted)" }}>{conv}%</span>
                  )}
                  <span style={{
                    fontFamily: "var(--font-cormorant), Georgia, serif",
                    fontSize: 22, fontWeight: 300, color: "var(--fg)", letterSpacing: "-0.5px",
                  }}>
                    {stage.count}
                  </span>
                </div>
              </div>
              <div style={{
                height: 5, background: "rgba(24,20,14,0.07)",
                borderRadius: 4, overflow: "hidden", position: "relative",
              }}>
                <div
                  className="absolute inset-y-0 left-0 transition-all duration-700"
                  style={{ width: `${pct}%`, background: color, borderRadius: 4 }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {funnel[0]?.count === 0 && (
        <p style={{ fontSize: 12, color: "var(--muted)", marginTop: 16 }}>
          No jobs yet — add a job and craft a CV to see the funnel.
        </p>
      )}
    </div>
  );
}
