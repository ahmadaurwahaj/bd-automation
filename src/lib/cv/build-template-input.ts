/**
 * Single authoritative builder for CVTemplateInput.
 * Used by both /api/cv/preview and /api/cv/export so data mapping
 * is never duplicated or inconsistent.
 *
 * Data-source rules (in priority order):
 *  1. Profile fields   — fullName, phone, city, country, URLs, photo
 *  2. User.email       — the auth email; profile.email is a rarely-set
 *                        optional override (CV-extracted), used first when present
 *  3. Profile.languages / technicalSkills / softSkills / certifications
 *                      — always override AI output; these are the user's
 *                        verified data, the AI must never drop or alter them
 *  4. AI sections      — summary, experience bullets, education (dates/degrees
 *                        are from the base CV, but tailored bullet wording)
 */

import fs from "fs/promises";
import type { CVTemplateInput, CVSections } from "./cv-types";

// ── Shapes returned by Prisma selects in the routes ──────────────────────────

export interface RouteProfile {
  fullName?: string | null;
  headline?: string | null;
  email?: string | null;          // rarely set; user.email is the real one
  phone?: string | null;
  city?: string | null;
  country?: string | null;
  linkedinUrl?: string | null;
  githubUrl?: string | null;
  portfolioUrl?: string | null;
  includePhotoInCv?: boolean | null;
  profilePhotoPath?: string | null;
  // Skills arrays merged into AI output
  technicalSkills?: string[];
  softSkills?: string[];
  certifications?: string[];
}

export interface RouteUser {
  email: string;                  // always present (auth identity)
}

// ── Main builder ─────────────────────────────────────────────────────────────

export async function buildCVTemplateInput(
  profile: RouteProfile | null,
  user: RouteUser,
  aiSections: CVSections,
): Promise<CVTemplateInput> {

  // 1. Contact info — email falls back to auth email when profile.email is unset
  const email = profile?.email?.trim() || user.email;
  const location = [profile?.city, profile?.country].filter(Boolean).join(", ") || null;

  // 2. Languages — use what the AI extracted from the actual base CV.
  //    Profile.languages is intentionally NOT used here: it may contain stale
  //    data from a previous extraction and would silently override the CV.
  const languages = aiSections.languages;

  // 3. Skills — merge profile arrays into AI skills so nothing is lost
  //    AI output for skills is kept; profile entries are added if not already present
  const aiTech  = aiSections.skills.technical;
  const aiSoft  = aiSections.skills.soft;
  const aiCerts = aiSections.skills.certifications;

  const profileTech  = profile?.technicalSkills  ?? [];
  const profileSoft  = profile?.softSkills       ?? [];
  const profileCerts = profile?.certifications   ?? [];

  // Union: start with AI (tailored / ordered for the role), add any profile
  // entries that the AI omitted (case-insensitive de-dup)
  const mergeSkills = (ai: string[], prof: string[]): string[] => {
    const seen = new Set(ai.map(s => s.toLowerCase()));
    const extras = prof.filter(s => !seen.has(s.toLowerCase()));
    return [...ai, ...extras];
  };

  const skills = {
    technical:      mergeSkills(aiTech,  profileTech),
    soft:           mergeSkills(aiSoft,  profileSoft),
    certifications: mergeSkills(aiCerts, profileCerts),
  };

  // 4. Assemble final sections (AI content + authoritative overrides)
  const sections: CVSections = {
    ...aiSections,
    languages,
    skills,
  };

  // 5. Build template input
  const templateInput: CVTemplateInput = {
    fullName:     profile?.fullName ?? "Candidate",
    headline:     profile?.headline  ?? undefined,
    email,
    phone:        profile?.phone     ?? undefined,
    location,
    linkedinUrl:  profile?.linkedinUrl  ?? undefined,
    githubUrl:    profile?.githubUrl    ?? undefined,
    portfolioUrl: profile?.portfolioUrl ?? undefined,
    sections,
  };

  // 6. Load photo if user opted in
  if (profile?.includePhotoInCv && profile.profilePhotoPath) {
    try {
      const photoBuffer = await fs.readFile(profile.profilePhotoPath);
      const isJpeg = photoBuffer[0] === 0xff && photoBuffer[1] === 0xd8;
      templateInput.photoBuffer = photoBuffer;
      templateInput.photoIsJpeg = isJpeg;
    } catch {
      // Photo file missing — silently continue without it
    }
  }

  return templateInput;
}
