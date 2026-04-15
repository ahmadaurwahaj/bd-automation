"use client";

import { useEffect, useRef, useState } from "react";

interface CountdownBarProps {
  seconds: number;
  onComplete: () => void;
  paused?: boolean;
}

export function CountdownBar({ seconds, onComplete, paused }: CountdownBarProps) {
  const [remaining, setRemaining] = useState(seconds);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (paused) return;
    if (remaining <= 0) {
      onCompleteRef.current();
      return;
    }
    const id = setTimeout(() => setRemaining((r) => r - 1), 1000);
    return () => clearTimeout(id);
  }, [remaining, paused]);

  const pct = (remaining / seconds) * 100;

  return (
    <div className="space-y-1.5">
      <div className="flex justify-between">
        <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
          Auto-submit in
        </p>
        <p
          className="text-xs font-mono font-semibold"
          style={{ color: remaining <= 10 ? "var(--negative)" : "var(--accent)" }}
        >
          {remaining}s
        </p>
      </div>
      <div className="h-1.5 border-2" style={{ borderColor: "var(--border)", background: "var(--bg-2)" }}>
        <div
          className="h-full transition-all"
          style={{
            width: `${pct}%`,
            background: remaining <= 10 ? "var(--negative)" : "var(--accent)",
            transitionDuration: "1s",
          }}
        />
      </div>
    </div>
  );
}
