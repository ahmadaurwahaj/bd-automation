interface MatchRingProps {
  pct: number;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export function MatchRing({ pct, size = 36, color = "#1B4A5C", strokeWidth = 3 }: MatchRingProps) {
  const r = (size - strokeWidth * 2) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (pct / 100) * circ;

  return (
    <svg
      width={size}
      height={size}
      style={{ flexShrink: 0 }}
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={`${color}1A`}
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        style={{ transform: "rotate(-90deg)", transformOrigin: "center" }}
      />
      <text
        x="50%"
        y="50%"
        dominantBaseline="central"
        textAnchor="middle"
        style={{
          fontSize: size * 0.35,
          fontWeight: 700,
          fontFamily: "var(--font-plus-jakarta)",
          fill: color,
        }}
      >
        {pct}
      </text>
    </svg>
  );
}
