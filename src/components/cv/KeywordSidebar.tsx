"use client";

import { useMemo } from "react";
import { CheckCircle, AlertCircle } from "lucide-react";

interface KeywordSidebarProps {
  jobKeywords: string[];
  cvContent: string;
  gaps: string[];
}

function includesKeyword(text: string, keyword: string) {
  return text.toLowerCase().includes(keyword.toLowerCase());
}

export function KeywordSidebar({ jobKeywords, cvContent, gaps }: KeywordSidebarProps) {
  const matched = useMemo(() => {
    return jobKeywords.filter((keyword) => includesKeyword(cvContent, keyword));
  }, [cvContent, jobKeywords]);
  const missing = useMemo(() => {
    return jobKeywords.filter((keyword) => !includesKeyword(cvContent, keyword));
  }, [cvContent, jobKeywords]);
  const score = jobKeywords.length > 0 ? Math.round((matched.length / jobKeywords.length) * 100) : 0;

  return (
    <div className="flex flex-col h-full border-l-2" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
      {/* Header */}
      <div className="px-4 py-3 border-b-2 flex-shrink-0" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest" style={{ color: "var(--muted)" }}>
          Keyword Match
        </p>
        <div className="flex items-baseline gap-2 mt-2">
          <span
            className="text-3xl font-mono font-semibold"
            style={{ color: score >= 70 ? "var(--positive)" : score >= 40 ? "var(--accent)" : "var(--negative)" }}
          >
            {score}%
          </span>
          <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>
            {matched.length}/{jobKeywords.length} keywords
          </span>
        </div>

        {/* Progress bar */}
        <div className="mt-2 h-1.5 border-2" style={{ borderColor: "var(--border)", background: "var(--bg-2)" }}>
          <div
            className="h-full transition-all duration-500"
            style={{
              width: `${score}%`,
              background: score >= 70 ? "var(--positive)" : score >= 40 ? "var(--accent)" : "var(--negative)",
            }}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Matched */}
        {matched.length > 0 && (
          <div>
            <p className="text-xs font-mono uppercase tracking-widest mb-2" style={{ color: "var(--muted)" }}>
              Matched
            </p>
            <div className="space-y-1">
              {matched.map((k) => (
                <div key={k} className="flex items-center gap-2">
                  <CheckCircle size={12} style={{ color: "var(--positive)", flexShrink: 0 }} />
                  <span className="text-xs font-mono" style={{ color: "var(--fg)" }}>{k}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Missing */}
        {missing.length > 0 ? (
          <div>
            <p className="text-xs font-mono uppercase tracking-widest mb-2" style={{ color: "var(--muted)" }}>
              Missing
            </p>
            <div className="space-y-1">
              {missing.map((k) => (
                <div key={k} className="flex items-center gap-2">
                  <AlertCircle size={12} style={{ color: "var(--negative)", flexShrink: 0 }} />
                  <span className="text-xs font-mono" style={{ color: "var(--muted)" }}>{k}</span>
                </div>
              ))}
            </div>
          </div>
        ) : jobKeywords.length === 0 ? (
          <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>
            No saved job keywords available.
          </p>
        ) : null}

        {/* Identified Gaps from AI */}
        {gaps.length > 0 && (
          <div>
            <p className="text-xs font-mono uppercase tracking-widest mb-2" style={{ color: "var(--muted)" }}>
              AI-Identified Gaps
            </p>
            <div className="space-y-1.5">
              {gaps.map((g, i) => (
                <div
                  key={i}
                  className="text-xs font-mono border-l-2 pl-2 py-1"
                  style={{ borderColor: "var(--negative)", color: "var(--muted)" }}
                >
                  {g}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
