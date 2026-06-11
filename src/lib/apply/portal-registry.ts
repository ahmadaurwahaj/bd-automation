// src/lib/apply/portal-registry.ts
// Maps a URL to a portal adapter ID and declares its automation support level.

export type PortalId =
  | "greenhouse"
  | "lever"
  | "workday"
  | "personio"
  | "smartrecruiters"
  | "stepstone"
  | "xing"
  | "generic";

// SUPPORTED  — full automation tested and enabled
// LIMITED    — automation works but may need user input (CAPTCHA, MFA)
// MANUAL_ONLY — Dossier can prepare but cannot submit; user must submit manually
// BLOCKED    — do not attempt automation (legal / ToS risk)
export type SupportLevel = "SUPPORTED" | "LIMITED" | "MANUAL_ONLY" | "BLOCKED";

interface PortalEntry {
  domains: string[];
  id: PortalId;
  support: SupportLevel;
  requiresAuth: boolean;
}

const REGISTRY: PortalEntry[] = [
  {
    domains: ["greenhouse.io", "boards.greenhouse"],
    id: "greenhouse",
    support: "SUPPORTED",
    requiresAuth: false,
  },
  {
    domains: ["lever.co"],
    id: "lever",
    support: "SUPPORTED",
    requiresAuth: false,
  },
  {
    domains: ["myworkdayjobs.com", "workday.com"],
    id: "workday",
    support: "LIMITED",
    requiresAuth: true,
  },
  {
    domains: ["personio.de", "personio.com"],
    id: "personio",
    support: "SUPPORTED",
    requiresAuth: false,
  },
  {
    domains: ["smartrecruiters.com"],
    id: "smartrecruiters",
    support: "SUPPORTED",
    requiresAuth: false,
  },
  {
    domains: ["stepstone.de", "stepstone.com", "stepstone.at"],
    id: "stepstone",
    support: "LIMITED",
    requiresAuth: true,
  },
  {
    domains: ["xing.com"],
    id: "xing",
    support: "LIMITED",
    requiresAuth: true,
  },
];

export function detectPortal(url: string): {
  id: PortalId;
  support: SupportLevel;
  requiresAuth: boolean;
} {
  const u = url.toLowerCase();
  for (const entry of REGISTRY) {
    if (entry.domains.some((d) => u.includes(d))) {
      return { id: entry.id, support: entry.support, requiresAuth: entry.requiresAuth };
    }
  }
  return { id: "generic", support: "LIMITED", requiresAuth: false };
}
