"use client";

import Link from "next/link";
import { Briefcase, FilePen, Settings } from "lucide-react";

export function QuickActions() {
  const actions = [
    {
      icon: Briefcase,
      label: "Browse Jobs",
      description: "View your tracked jobs and apply",
      href: "/jobs",
      accent: true,
    },
    {
      icon: FilePen,
      label: "Add a Job",
      description: "Track a new job and craft a tailored CV",
      href: "/jobs?import=1",
      accent: false,
    },
    {
      icon: Settings,
      label: "Profile & CV",
      description: "Update your profile and base CV",
      href: "/settings",
      accent: false,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 lg:gap-4">
      {actions.map((action) => {
        const Icon = action.icon;
        return (
          <Link
            key={action.label}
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
