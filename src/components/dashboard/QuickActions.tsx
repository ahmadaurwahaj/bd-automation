"use client";

import Link from "next/link";
import { Briefcase, Radar, GitBranch } from "lucide-react";

interface QuickActionsProps {
  pipelineCount: number;
}

export function QuickActions({ pipelineCount }: QuickActionsProps) {
  const actions = [
    {
      icon: Briefcase,
      label: "Evaluate New Offer",
      description: "Paste a URL or JD and let Claude score it",
      href: "/evaluate",
      accent: true,
    },
    {
      icon: Radar,
      label: "Scan Portals",
      description: "Discover new openings at 45+ companies",
      href: "/scan",
      accent: false,
    },
    {
      icon: GitBranch,
      label: pipelineCount > 0 ? `Process Pipeline (${pipelineCount})` : "Process Pipeline",
      description: "Evaluate all pending URLs in your inbox",
      href: "/pipeline",
      accent: false,
      badge: pipelineCount > 0 ? pipelineCount : null,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 lg:gap-4">
      {actions.map((action) => {
        const Icon = action.icon;
        return (
          <Link
            key={action.href}
            href={action.href}
            className="border-2 p-4 lg:p-5 flex flex-col gap-3 transition-colors group"
            style={{
              background: action.accent ? "var(--accent)" : "var(--surface)",
              borderColor: action.accent ? "var(--accent)" : "var(--border)",
              color: action.accent ? "var(--accent-fg)" : "var(--fg)",
            }}
            onMouseEnter={(e) => {
              if (action.accent) {
                e.currentTarget.style.background = "var(--accent-hover)";
              } else {
                e.currentTarget.style.background = "var(--surface-2)";
                e.currentTarget.style.borderColor = "var(--accent)";
              }
            }}
            onMouseLeave={(e) => {
              if (action.accent) {
                e.currentTarget.style.background = "var(--accent)";
              } else {
                e.currentTarget.style.background = "var(--surface)";
                e.currentTarget.style.borderColor = "var(--border)";
              }
            }}
          >
            <div className="flex items-center justify-between">
              <Icon size={18} style={{ color: action.accent ? "var(--accent-fg)" : "var(--accent)" }} />
              {action.badge && (
                <span
                  className="text-xs font-mono px-1.5 py-0.5 border"
                  style={{ background: "var(--fg)", color: "var(--bg)", borderColor: "var(--fg)" }}
                >
                  {action.badge}
                </span>
              )}
            </div>
            <div>
              <p className="font-semibold text-sm">{action.label}</p>
              <p
                className="text-xs mt-0.5"
                style={{ color: action.accent ? "rgba(5,42,30,0.65)" : "var(--muted)" }}
              >
                {action.description}
              </p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
