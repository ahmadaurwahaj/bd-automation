"use client";

import { useEffect, useState, useRef } from "react";
import { Loader2 } from "lucide-react";

interface PdfPreviewProps {
  url: string;
  className?: string;
  height?: string;
  postData?: any;
}

export function PdfPreview({ url, className = "", height = "600px", postData }: PdfPreviewProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const prevObjectUrl = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const fetchOptions: RequestInit = postData 
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(postData),
            }
          : { method: "GET" };

        const res = await fetch(url, fetchOptions);
        if (!res.ok) {
          const text = await res.text();
          let msg = `Failed to load PDF (${res.status})`;
          try {
            const data = JSON.parse(text);
            if (data.error) msg = data.error;
          } catch {}
          throw new Error(msg);
        }
        const blob = await res.blob();
        if (cancelled) return;

        const newUrl = URL.createObjectURL(blob);
        // Revoke the previous blob URL to avoid memory leaks
        if (prevObjectUrl.current) URL.revokeObjectURL(prevObjectUrl.current);
        prevObjectUrl.current = newUrl;
        setObjectUrl(newUrl);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load PDF");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [url, JSON.stringify(postData)]);

  // Revoke on unmount
  useEffect(() => {
    return () => {
      if (prevObjectUrl.current) URL.revokeObjectURL(prevObjectUrl.current);
    };
  }, []);

  return (
    <div
      className={`relative border-2 overflow-hidden ${className}`}
      style={{ borderColor: "var(--border)", background: "#f5f5f5", height }}
    >
      {loading && (
        <div
          className="absolute inset-0 flex items-center justify-center gap-2"
          style={{ background: "rgba(255,255,255,0.9)", zIndex: 10 }}
        >
          <Loader2 size={16} className="animate-spin" style={{ color: "var(--muted)" }} />
          <span className="text-sm font-mono" style={{ color: "var(--muted)" }}>
            Loading PDF...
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

      {objectUrl && !loading && (
        <iframe
          src={`${objectUrl}#toolbar=0&navpanes=0`}
          className="w-full h-full border-0"
          title="PDF Preview"
        />
      )}
    </div>
  );
}
