"use client";

import { useEffect, useState } from "react";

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
      const eased = 1 - Math.pow(1 - p, 3); // ease-out-cubic
      setVal(eased * target);
      if (p < 1) requestAnimationFrame(raf);
      else setVal(target);
    };
    requestAnimationFrame(raf);
  }, [target]);

  return <>{decimals > 0 ? val.toFixed(decimals) : Math.round(val)}</>;
}

const cards = (props: KpiCardsProps) => [
  { label: "Applications", value: props.total, suffix: "", decimals: 0 },
  { label: "Applied", value: props.applied, suffix: "", decimals: 0 },
  { label: "Interviews", value: props.interviews, suffix: "", decimals: 0 },
  {
    label: "Avg Score",
    value: props.avgScore ?? 0,
    suffix: props.avgScore !== null ? "/5" : "",
    decimals: 1,
    empty: props.avgScore === null,
  },
];

export function KpiCards(props: KpiCardsProps) {
  const items = cards(props);

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 border-2" style={{ borderColor: "var(--border)" }}>
      {items.map((item, i) => (
        <div
          key={item.label}
          className={[
            "p-4 lg:p-5",
            i % 2 === 0 ? "border-r-2" : "",
            i < 2 ? "border-b-2 lg:border-b-0" : "",
            i < 3 ? "lg:border-r-2" : "lg:border-r-0",
          ].join(" ")}
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}
        >
          <p className="text-xs font-mono uppercase tracking-widest mb-2 lg:mb-3" style={{ color: "var(--muted)" }}>
            {item.label}
          </p>
          <p className="text-3xl lg:text-4xl font-semibold font-mono" style={{ color: "var(--fg)" }}>
            {item.empty ? (
              "—"
            ) : (
              <>
                <AnimatedNumber target={item.value} decimals={item.decimals} />
                {item.suffix && (
                  <span className="text-lg lg:text-xl" style={{ color: "var(--muted)" }}>
                    {item.suffix}
                  </span>
                )}
              </>
            )}
          </p>
        </div>
      ))}
    </div>
  );
}
