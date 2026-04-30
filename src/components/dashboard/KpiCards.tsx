"use client";

import { useEffect, useState } from "react";
import { TrendingUp } from "lucide-react";

interface KpiCardsProps {
  total: number;
  applied: number;
  interviews: number;
  avgScore: number | null;
}

function AnimatedNumber({ target, decimals = 0 }: { target: number; decimals?: number }) {
  const [val, setVal] = useState(0);

  useEffect(() => {
    if (target === 0) return;
    const duration = 800;
    const start = performance.now();
    const raf = (now: number) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(eased * target);
      if (p < 1) requestAnimationFrame(raf);
      else setVal(target);
    };
    requestAnimationFrame(raf);
  }, [target]);

  return <>{decimals > 0 ? val.toFixed(decimals) : Math.round(val)}</>;
}

const cards = (props: KpiCardsProps) => [
  { label: "Applications", value: props.total,        suffix: "",   decimals: 0, color: "var(--accent)" },
  { label: "Applied",      value: props.applied,      suffix: "",   decimals: 0, color: "var(--cta)"    },
  { label: "Interviews",   value: props.interviews,   suffix: "",   decimals: 0, color: "var(--muted)"  },
  {
    label: "Avg Score",
    value: props.avgScore ?? 0,
    suffix: props.avgScore !== null ? "/5" : "",
    decimals: 1,
    empty: props.avgScore === null,
    color: "var(--muted)",
  },
];

export function KpiCards(props: KpiCardsProps) {
  const items = cards(props);

  return (
    <div
      className="flex"
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        boxShadow: "var(--shadow)",
        overflow: "hidden",
      }}
    >
      {items.map((item, i) => (
        <div
          key={item.label}
          className="flex-1 p-5 lg:p-6"
          style={{
            borderRight: i < items.length - 1 ? "1px solid var(--border)" : "none",
          }}
        >
          <p
            className="text-xs uppercase tracking-widest mb-3"
            style={{ color: "var(--muted)", fontWeight: 600 }}
          >
            {item.label}
          </p>
          <p
            style={{
              fontFamily: "var(--font-cormorant), Georgia, serif",
              fontSize: 42,
              fontWeight: 300,
              color: "var(--fg)",
              letterSpacing: "-2px",
              lineHeight: 1,
            }}
          >
            {"empty" in item && item.empty ? (
              "—"
            ) : (
              <>
                <AnimatedNumber target={item.value} decimals={item.decimals} />
                {item.suffix && (
                  <span style={{ fontSize: 20, color: "var(--muted)", fontWeight: 300 }}>
                    {item.suffix}
                  </span>
                )}
              </>
            )}
          </p>
          <div className="flex items-center gap-1 mt-2" style={{ color: item.color, fontSize: 12, fontWeight: 500 }}>
            <TrendingUp size={12} />
          </div>
        </div>
      ))}
    </div>
  );
}
