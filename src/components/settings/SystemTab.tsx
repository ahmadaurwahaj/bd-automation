"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

export function SystemTab() {
  const [checking, setChecking] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<{
    status: string;
    local?: string;
    remote?: string;
    changelog?: string;
  } | null>(null);

  const checkUpdates = async () => {
    setChecking(true);
    setUpdateStatus(null);
    const res = await fetch("/api/settings/system/updates").catch(() => null);
    if (res?.ok) setUpdateStatus(await res.json());
    else setUpdateStatus({ status: "offline" });
    setChecking(false);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Version */}
      <div className="border-2 p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-4" style={{ color: "var(--muted)" }}>
          career-ops version
        </p>
        <div className="flex items-center gap-3">
          <code
            className="text-sm font-mono px-3 py-1.5 border-2"
            style={{ background: "var(--bg-2)", borderColor: "var(--border)", color: "var(--fg)" }}
          >
            checking...
          </code>

          <button
            onClick={checkUpdates}
            disabled={checking}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border-2 transition-colors disabled:opacity-50"
            style={{ borderColor: "var(--border)", color: "var(--muted)", background: "transparent" }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--accent)"; e.currentTarget.style.color = "var(--accent)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--muted)"; }}
          >
            {checking ? <Loader2 size={11} className="animate-spin" /> : null}
            {checking ? "Checking..." : "Check for updates"}
          </button>
        </div>

        {updateStatus && (
          <div className="mt-3">
            {updateStatus.status === "up-to-date" && (
              <p className="text-xs font-mono" style={{ color: "var(--positive)" }}>✓ You are on the latest version.</p>
            )}
            {updateStatus.status === "update-available" && (
              <div
                className="border-2 border-l-4 px-4 py-3"
                style={{ borderColor: "var(--border)", borderLeftColor: "var(--accent)", background: "var(--surface)" }}
              >
                <p className="text-sm font-semibold mb-1" style={{ color: "var(--fg)" }}>
                  Update available: v{updateStatus.local} → v{updateStatus.remote}
                </p>
                {updateStatus.changelog && (
                  <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>{updateStatus.changelog}</p>
                )}
                <p className="text-xs mt-2" style={{ color: "var(--muted)" }}>
                  Run <code className="font-mono px-1 border" style={{ background: "var(--bg-2)", borderColor: "var(--border)" }}>node update-system.mjs apply</code> in your terminal to update.
                </p>
              </div>
            )}
            {updateStatus.status === "offline" && (
              <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>Could not reach update server.</p>
            )}
            {updateStatus.status === "dismissed" && (
              <p className="text-xs font-mono" style={{ color: "var(--muted)" }}>Update check dismissed.</p>
            )}
          </div>
        )}
      </div>

      {/* About */}
      <div className="border-2 p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: "var(--muted)" }}>About</p>
        <div className="space-y-2 text-sm" style={{ color: "var(--muted)" }}>
          <p>
            <strong style={{ color: "var(--fg)" }}>Dossier</strong> is the web GUI for{" "}
            <a href="https://github.com/santifer/career-ops" target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent)" }} className="underline underline-offset-2">
              career-ops
            </a>
            , an AI-powered job search pipeline built on Claude Code.
          </p>
          <p>
            Your data (CV, applications, reports) lives in <code className="text-xs font-mono px-1 border" style={{ background: "var(--bg-2)", borderColor: "var(--border)", color: "var(--fg)" }}>gui/data/users/</code> and is never transmitted anywhere.
          </p>
        </div>
      </div>
    </div>
  );
}
