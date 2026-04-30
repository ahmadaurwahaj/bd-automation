// POST /api/jobs/import
// Accepts an array of job objects and bulk-creates them for the current user.
// Lenient validation: unknown fields are ignored, missing optional fields get defaults.
// Duplicate applicationUrl (per user) is silently skipped.

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

interface JobInput {
  // Required
  title?: string;
  company?: string;
  applicationUrl?: string;
  // Core
  description?: string;
  location?: string;
  remotePolicy?: string;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  companyType?: string;
  companyDomain?: string;
  source?: string;
  // Dates
  postedAt?: string;        // ISO 8601 string, e.g. "2024-03-15" or "2024-03-15T09:00:00Z"
  // Match data (from your own analysis or another tool)
  matchScore?: number;      // 0–100
  matchReasons?: string[];  // Requirements you meet
  gaps?: string[];          // Requirements you lack
}

function parseDate(value: unknown): Date | null {
  if (!value || typeof value !== "string") return null;
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

function parseScore(value: unknown): number | null {
  if (typeof value !== "number") return null;
  const n = Math.round(value);
  return n >= 0 && n <= 100 ? n : null;
}

function parseStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
              .map((v) => v.trim());
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = session.user.id;

  let body: { jobs?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!Array.isArray(body.jobs) || body.jobs.length === 0) {
    return NextResponse.json({ error: "jobs must be a non-empty array" }, { status: 400 });
  }

  if (body.jobs.length > 100) {
    return NextResponse.json({ error: "Maximum 100 jobs per import" }, { status: 400 });
  }

  const results = {
    added: 0,
    skipped: 0,
    errors: [] as string[],
  };

  for (let i = 0; i < body.jobs.length; i++) {
    const raw = body.jobs[i] as JobInput;
    const idx = i + 1;

    // ── Required fields ────────────────────────────────────────────────────────
    const title = raw.title?.trim();
    const company = raw.company?.trim();
    const applicationUrl = raw.applicationUrl?.trim();

    if (!title) { results.errors.push(`Job ${idx}: "title" is required`); continue; }
    if (!company) { results.errors.push(`Job ${idx}: "company" is required`); continue; }
    if (!applicationUrl) { results.errors.push(`Job ${idx}: "applicationUrl" is required`); continue; }

    try { new URL(applicationUrl); } catch {
      results.errors.push(`Job ${idx} (${title}): "applicationUrl" is not a valid URL`);
      continue;
    }

    // ── Optional fields ────────────────────────────────────────────────────────
    const matchScore  = parseScore(raw.matchScore);
    const postedAt    = parseDate(raw.postedAt);
    const gaps        = parseStringArray(raw.gaps);
    const matchReasons = parseStringArray(raw.matchReasons);

    try {
      await prisma.job.create({
        data: {
          userId,
          title,
          company,
          applicationUrl,
          description:    raw.description?.trim() || "",
          location:       raw.location?.trim()    || null,
          remotePolicy:   raw.remotePolicy?.trim() || null,
          salaryMin:      typeof raw.salaryMin === "number" ? raw.salaryMin : null,
          salaryMax:      typeof raw.salaryMax === "number" ? raw.salaryMax : null,
          salaryCurrency: raw.salaryCurrency?.trim() || "EUR",
          companyType:    raw.companyType?.trim()    || "other",
          companyDomain:  raw.companyDomain?.trim()  || null,
          source:         raw.source?.trim()         || "manual",
          postedAt,
          matchScore,
          matchReasons,
          gaps,
        },
      });
      results.added++;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("Unique constraint")) {
        results.skipped++;
      } else {
        results.errors.push(`Job ${idx} (${title}): ${msg}`);
      }
    }
  }

  return NextResponse.json(results, { status: results.added > 0 ? 201 : 200 });
}
