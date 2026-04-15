"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";

interface DocxPreviewProps {
  url: string;
  className?: string;
  height?: string;
}

export function DocxPreview({ url, className = "", height = "600px" }: DocxPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    let cancelled = false;

    async function render() {
      setLoading(true);
      setError(null);

      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Failed to fetch CV: ${res.status} ${res.statusText}`);
        const blob = await res.blob();

        if (cancelled) return;

        const { renderAsync } = await import("docx-preview");

        if (cancelled || !containerRef.current) return;

        // Clear previous render
        containerRef.current.innerHTML = "";

        await renderAsync(blob, containerRef.current, undefined, {
          className: "docx-preview",
          inWrapper: false,
        });
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to render document");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    render();

    return () => {
      cancelled = true;
    };
  }, [url]);

  return (
    <div
      className={`relative border-2 overflow-y-auto ${className}`}
      style={{
        borderColor: "var(--border)",
        background: "#ffffff",
        height,
      }}
    >
      {loading && (
        <div
          className="absolute inset-0 flex items-center justify-center gap-2"
          style={{ background: "rgba(255,255,255,0.9)", zIndex: 10 }}
        >
          <Loader2 size={16} className="animate-spin" style={{ color: "var(--muted)" }} />
          <span className="text-sm font-mono" style={{ color: "var(--muted)" }}>
            Loading preview...
          </span>
        </div>
      )}

      {error && !loading && (
        <div className="p-6">
          <p
            className="text-xs font-mono border-l-2 pl-3 py-1"
            style={{
              color: "var(--negative)",
              borderColor: "var(--negative)",
              background: "var(--negative-bg)",
            }}
          >
            {error}
          </p>
        </div>
      )}

      <div ref={containerRef} className="docx-preview-container" style={{ padding: "1rem" }} />
    </div>
  );
}
