// lib/stagehand/detect.ts — Portal type detection from URL

export type PortalType = "stepstone" | "xing" | "greenhouse" | "lever" | "workday" | "other";

export function detectPortalType(url: string): PortalType {
  const u = url.toLowerCase();
  if (u.includes("stepstone.")) return "stepstone";
  if (u.includes("xing.com")) return "xing";
  if (u.includes("greenhouse.io") || u.includes("boards.greenhouse")) return "greenhouse";
  if (u.includes("jobs.lever.co") || u.includes("lever.co")) return "lever";
  if (u.includes("workday.com") || u.includes("myworkdayjobs.com")) return "workday";
  return "other";
}
