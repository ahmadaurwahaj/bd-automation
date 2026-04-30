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
      primary: true,
    },
    {
      icon: FilePen,
      label: "Add a Job",
      description: "Track a new job and craft a tailored CV",
      href: "/jobs?import=1",
      primary: false,
    },
    {
      icon: Settings,
      label: "Profile & CV",
      description: "Update your profile and base CV",
      href: "/settings",
      primary: false,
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
            className="flex flex-col gap-3 transition-all group"
            style={{
              background: action.primary ? "var(--cta)" : "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: 12,
              padding: "20px 22px",
              boxShadow: action.primary ? "0 2px 8px rgba(191,91,39,0.25)" : "var(--shadow-sm)",
              textDecoration: "none",
              color: action.primary ? "var(--cta-fg)" : "var(--fg)",
            }}
            onMouseEnter={(e) => {
              if (action.primary) {
                e.currentTarget.style.background = "var(--cta-hover)";
              } else {
                e.currentTarget.style.background = "var(--accent-light)";
                e.currentTarget.style.borderColor = "rgba(27,74,92,0.2)";
              }
            }}
            onMouseLeave={(e) => {
              if (action.primary) {
                e.currentTarget.style.background = "var(--cta)";
              } else {
                e.currentTarget.style.background = "var(--surface)";
                e.currentTarget.style.borderColor = "var(--border)";
              }
            }}
          >
            <div className="flex items-center justify-between">
              <div style={{
                width: 36, height: 36, borderRadius: 8,
                background: action.primary ? "rgba(255,255,255,0.2)" : "var(--accent-light)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <Icon size={18} style={{ color: action.primary ? "white" : "var(--accent)" }} />
              </div>
            </div>
            <div>
              <p style={{ fontWeight: 600, fontSize: 14 }}>{action.label}</p>
              <p style={{
                fontSize: 12, marginTop: 3,
                color: action.primary ? "rgba(255,255,255,0.75)" : "var(--muted)",
              }}>
                {action.description}
              </p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
