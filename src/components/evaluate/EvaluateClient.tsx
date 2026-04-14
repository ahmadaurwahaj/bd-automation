"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Loader2, CheckCircle2, XCircle, RotateCcw } from "lucide-react";

type Phase = "idle" | "running" | "done" | "error";

interface EvaluateClientProps {
  hasApiKey: boolean;
}

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "de", label: "German" },
  { value: "fr", label: "French" },
  { value: "ja", label: "Japanese" },
];

function parseScore(text: string): number | null {
  const m = text.match(/\*{0,2}Score[:\s*]+(\d+(?:\.\d+)?)\s*\/\s*5\*{0,2}/i)
    ?? text.match(/(\d+(?:\.\d+)?)\s*\/\s*5/);
  if (!m) return null;
  const v = parseFloat(m[1]);
  return isNaN(v) ? null : Math.min(5, Math.max(0, v));
}

function ScoreBadge({ score }: { score: number }) {
  const color =
    score >= 4.5 ? "var(--positive)" :
    score >= 4.0 ? "var(--accent)" :
    score >= 3.5 ? "#e6a817" :
    "var(--negative)";
  const bg =
    score >= 4.5 ? "rgba(0,224,122,0.15)" :
    score >= 4.0 ? "rgba(0,201,160,0.12)" :
    score >= 3.5 ? "rgba(230,168,23,0.12)" :
    "rgba(255,69,96,0.1)";

  return (
    <span
      className="text-4xl font-mono font-semibold px-4 py-1.5 border-2"
      style={{ color, background: bg, borderColor: color }}
    >
      {score.toFixed(1)}/5
    </span>
  );
}

export function EvaluateClient({ hasApiKey }: EvaluateClientProps) {
  const [input, setInput] = useState("");
  const [language, setLanguage] = useState("en");
  const [phase, setPhase] = useState<Phase>("idle");
  const [output, setOutput] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [jobId, setJobId] = useState<string | null>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  const outputRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const router = useRouter();

  // Auto-scroll to bottom of output
  useEffect(() => {
    if (autoScroll && outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [output, autoScroll]);

  const handleScroll = useCallback(() => {
    if (!outputRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = outputRef.current;
    const atBottom = scrollHeight - scrollTop - clientHeight < 80;
    setAutoScroll(atBottom);
  }, []);

  const handleCancel = useCallback(async () => {
    abortRef.current?.abort();
    if (jobId) {
      await fetch("/api/jobs/active", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId }),
      }).catch(() => {});
    }
    setPhase("idle");
  }, [jobId]);

  const handleSubmit = useCallback(async () => {
    if (!input.trim() || phase === "running") return;

    setPhase("running");
    setOutput("");
    setErrorMsg("");
    setAutoScroll(true);

    const abort = new AbortController();
    abortRef.current = abort;

    try {
      const res = await fetch("/api/claude/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: input.trim(), language }),
        signal: abort.signal,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Request failed" }));
        if (res.status === 409) {
          // Another job is running — cancel it first, then show error
          throw new Error("Another evaluation is already running. Cancel it from the status bar and try again.");
        }
        throw new Error(err.error ?? "Request failed");
      }

      const reader = res.body!.getReader();
      const dec = new TextDecoder();
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });

        const lines = buf.split("\n");
        buf = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(6));
            if (event.type === "start") setJobId(event.jobId);
            else if (event.type === "chunk") setOutput((prev) => prev + event.text);
            else if (event.type === "done") {
              setPhase(event.success ? "done" : "error");
              if (!event.success) setErrorMsg("Claude exited with an error. Check the output above.");
            } else if (event.type === "error") {
              setPhase("error");
              setErrorMsg(event.message ?? "Unknown error");
            }
          } catch { /* skip malformed */ }
        }
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === "AbortError") return;
      setPhase("error");
      setErrorMsg(err instanceof Error ? err.message : "Unknown error");
    } finally {
      abortRef.current = null;
    }
  }, [input, language, phase]);

  const handleReset = () => {
    setPhase("idle");
    setOutput("");
    setErrorMsg("");
    setJobId(null);
  };

  const score = output ? parseScore(output) : null;

  return (
    <div className="space-y-5">
      {/* No API key warning */}
      {!hasApiKey && (
        <div
          className="border-2 border-l-4 px-5 py-5 flex flex-col sm:flex-row sm:items-center gap-4"
          style={{ borderColor: "var(--border)", borderLeftColor: "var(--accent)", background: "var(--surface)" }}
        >
          <div className="flex-1">
            <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--accent)" }}>
              API Key Required
            </p>
            <p className="text-sm" style={{ color: "var(--muted)" }}>
              Add your Anthropic API key in Settings to start evaluating job offers.
            </p>
          </div>
          <a
            href="/settings"
            className="px-4 py-2 text-sm font-semibold transition-colors flex-shrink-0 text-center"
            style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "var(--accent-hover)")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "var(--accent)")}
          >
            Go to Settings →
          </a>
        </div>
      )}

      {/* Input form — shown in idle/error state, only when API key is present */}
      {hasApiKey && (phase === "idle" || phase === "error") && (
        <div className="border-2 p-5 lg:p-6 space-y-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div>
            <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
              Job URL or Description
            </label>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="https://jobs.example.com/role/12345&#10;&#10;— or —&#10;&#10;Paste the full job description here..."
              rows={8}
              className="w-full border-2 px-3 py-2.5 text-sm font-mono resize-none outline-none transition-colors"
              style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--fg)" }}
              onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
              onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
            />
          </div>

          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
                Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="border-2 px-3 py-2 text-sm font-mono outline-none transition-colors"
                style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--fg)" }}
                onFocus={(e) => (e.currentTarget.style.borderColor = "var(--accent)")}
                onBlur={(e) => (e.currentTarget.style.borderColor = "var(--border)")}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.value} value={l.value}>{l.label}</option>
                ))}
              </select>
            </div>

            <button
              onClick={handleSubmit}
              disabled={!input.trim()}
              className="px-6 py-2.5 text-sm font-semibold tracking-wide transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
              onMouseEnter={(e) => { if (input.trim()) e.currentTarget.style.background = "var(--accent-hover)"; }}
              onMouseLeave={(e) => (e.currentTarget.style.background = "var(--accent)")}
            >
              Evaluate →
            </button>
          </div>

          {phase === "error" && errorMsg && (
            <div
              className="border-l-2 px-3 py-2 text-xs font-mono"
              style={{ borderColor: "var(--negative)", color: "var(--negative)", background: "var(--negative-bg)" }}
            >
              {errorMsg}
            </div>
          )}
        </div>
      )}

      {/* Streaming output panel */}
      {(phase === "running" || phase === "done" || (phase === "error" && output)) && (
        <div className="border-2" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          {/* Panel header */}
          <div
            className="px-4 lg:px-5 py-3 border-b-2 flex items-center justify-between gap-3"
            style={{ borderColor: "var(--border)", background: "var(--bg-2)" }}
          >
            <div className="flex items-center gap-2">
              {phase === "running" && (
                <Loader2 size={14} className="animate-spin" style={{ color: "var(--accent)" }} />
              )}
              {phase === "done" && (
                <CheckCircle2 size={14} style={{ color: "var(--positive)" }} />
              )}
              {phase === "error" && (
                <XCircle size={14} style={{ color: "var(--negative)" }} />
              )}
              <span className="text-xs font-mono uppercase tracking-widest" style={{ color: "var(--muted)" }}>
                {phase === "running" ? "Evaluating..." : phase === "done" ? "Evaluation complete" : "Evaluation failed"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {phase === "running" && (
                <button
                  onClick={handleCancel}
                  className="text-xs font-mono px-2 py-1 border-2 transition-colors"
                  style={{ borderColor: "var(--border)", color: "var(--muted)" }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--negative)"; e.currentTarget.style.color = "var(--negative)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
                >
                  Cancel
                </button>
              )}
              {(phase === "done" || phase === "error") && (
                <button
                  onClick={handleReset}
                  className="flex items-center gap-1.5 text-xs font-mono px-2 py-1 border-2 transition-colors"
                  style={{ borderColor: "var(--border)", color: "var(--muted)" }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--accent)"; e.currentTarget.style.color = "var(--accent)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
                >
                  <RotateCcw size={11} />
                  New evaluation
                </button>
              )}
            </div>
          </div>

          {/* Markdown output */}
          <div
            ref={outputRef}
            onScroll={handleScroll}
            className="overflow-y-auto"
            style={{ maxHeight: "60vh", padding: "24px 28px" }}
          >
            {output ? (
              <div className="prose-evaluate">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    h1: ({ children }) => (
                      <h1 className="text-xl font-semibold font-mono mt-6 mb-3 pb-2 border-b-2" style={{ color: "var(--fg)", borderColor: "var(--border)" }}>
                        {children}
                      </h1>
                    ),
                    h2: ({ children }) => (
                      <h2 className="text-base font-semibold font-mono mt-5 mb-2" style={{ color: "var(--fg)" }}>
                        {children}
                      </h2>
                    ),
                    h3: ({ children }) => (
                      <h3 className="text-sm font-semibold font-mono mt-4 mb-1.5" style={{ color: "var(--accent)" }}>
                        {children}
                      </h3>
                    ),
                    p: ({ children }) => (
                      <p className="text-sm leading-relaxed mb-3" style={{ color: "var(--fg)" }}>
                        {children}
                      </p>
                    ),
                    strong: ({ children }) => (
                      <strong className="font-semibold" style={{ color: "var(--fg)" }}>{children}</strong>
                    ),
                    ul: ({ children }) => (
                      <ul className="text-sm mb-3 space-y-1 pl-4" style={{ color: "var(--fg)" }}>{children}</ul>
                    ),
                    ol: ({ children }) => (
                      <ol className="text-sm mb-3 space-y-1 pl-4 list-decimal" style={{ color: "var(--fg)" }}>{children}</ol>
                    ),
                    li: ({ children }) => (
                      <li className="leading-relaxed" style={{ color: "var(--fg)" }}>
                        <span className="mr-1" style={{ color: "var(--accent)" }}>›</span>{children}
                      </li>
                    ),
                    table: ({ children }) => (
                      <div className="overflow-x-auto mb-4">
                        <table className="w-full text-sm border-2" style={{ borderColor: "var(--border)" }}>
                          {children}
                        </table>
                      </div>
                    ),
                    thead: ({ children }) => (
                      <thead style={{ background: "var(--bg-2)" }}>{children}</thead>
                    ),
                    th: ({ children }) => (
                      <th className="text-left px-3 py-2 text-xs font-mono uppercase tracking-wider border-b-2" style={{ color: "var(--muted)", borderColor: "var(--border)" }}>
                        {children}
                      </th>
                    ),
                    td: ({ children }) => (
                      <td className="px-3 py-2 border-b" style={{ color: "var(--fg)", borderColor: "var(--border)" }}>
                        {children}
                      </td>
                    ),
                    code: ({ children, className }) => {
                      const isBlock = className?.includes("language-");
                      return isBlock ? (
                        <code className="block text-xs font-mono p-3 mb-3 overflow-x-auto border-2" style={{ background: "var(--bg-2)", borderColor: "var(--border)", color: "var(--fg)" }}>
                          {children}
                        </code>
                      ) : (
                        <code className="text-xs font-mono px-1.5 py-0.5 border" style={{ background: "var(--bg-2)", borderColor: "var(--border)", color: "var(--accent)" }}>
                          {children}
                        </code>
                      );
                    },
                    blockquote: ({ children }) => (
                      <blockquote className="border-l-4 pl-4 mb-3 italic" style={{ borderColor: "var(--accent)", color: "var(--muted)" }}>
                        {children}
                      </blockquote>
                    ),
                    hr: () => <hr className="border-t-2 my-5" style={{ borderColor: "var(--border)" }} />,
                  }}
                >
                  {output}
                </ReactMarkdown>
              </div>
            ) : (
              <div className="flex items-center gap-2 py-4">
                <Loader2 size={14} className="animate-spin" style={{ color: "var(--muted)" }} />
                <span className="text-sm font-mono" style={{ color: "var(--muted)" }}>
                  Starting evaluation...
                </span>
              </div>
            )}
          </div>

          {/* Completion summary */}
          {phase === "done" && (
            <div
              className="px-4 lg:px-5 py-4 border-t-2 flex items-center justify-between gap-4 flex-wrap"
              style={{ borderColor: "var(--border)", background: "var(--bg-2)" }}
            >
              <div className="flex items-center gap-4">
                {score !== null ? (
                  <>
                    <ScoreBadge score={score} />
                    <div>
                      <p className="text-xs font-mono uppercase tracking-widest mb-0.5" style={{ color: "var(--muted)" }}>
                        Final Score
                      </p>
                      <p className="text-sm font-semibold" style={{ color: score >= 4.0 ? "var(--positive)" : score >= 3.5 ? "#e6a817" : "var(--negative)" }}>
                        {score >= 4.5 ? "Strong match — apply" :
                         score >= 4.0 ? "Good match — worth applying" :
                         score >= 3.5 ? "Borderline — review carefully" :
                         "Low fit — consider skipping"}
                      </p>
                    </div>
                  </>
                ) : (
                  <p className="text-sm font-mono" style={{ color: "var(--muted)" }}>Evaluation complete.</p>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => router.push("/reports")}
                  className="px-4 py-2 text-sm font-mono border-2 transition-colors"
                  style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--accent)"; e.currentTarget.style.color = "var(--accent)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
                >
                  View Reports
                </button>
                <button
                  onClick={handleReset}
                  className="px-4 py-2 text-sm font-semibold transition-colors"
                  style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "var(--accent-hover)")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "var(--accent)")}
                >
                  Evaluate Another →
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
