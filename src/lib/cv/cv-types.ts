// Structured CV sections — the AI returns this JSON, the template consumes it

export interface ExperienceEntry {
  title: string;
  company: string;
  location?: string;
  startDate: string;
  endDate: string;
  current?: boolean;
  bullets: string[];
}

export interface EducationEntry {
  degree: string;
  field?: string;
  institution: string;
  location?: string;
  startYear?: string;
  endYear?: string;
  grade?: string;
}

export interface LanguageEntry {
  language: string;
  level: string; // native | fluent | professional | conversational | basic
}

export interface CVSkills {
  technical: string[];
  soft: string[];
  certifications: string[];
}

export interface CVSections {
  summary?: string;
  experience: ExperienceEntry[];
  education: EducationEntry[];
  skills: CVSkills;
  languages: LanguageEntry[];
}

// What the template generator receives
export interface CVTemplateInput {
  // Header — always from profile (not AI)
  fullName: string;
  headline?: string | null;
  email?: string | null;
  phone?: string | null;
  location?: string | null;   // "Berlin, Germany"
  linkedinUrl?: string | null;
  githubUrl?: string | null;
  portfolioUrl?: string | null;

  // Optional photo
  photoBuffer?: Buffer | null;
  photoIsJpeg?: boolean;      // true = JPEG, false = PNG

  // Tailored content from AI
  sections: CVSections;
}

// Safe parser — returns null if invalid JSON or wrong shape
export function parseCVSections(raw: string): CVSections | null {
  if (!raw?.trim()) return null;

  // Try multiple extraction strategies in order
  const candidates = extractJsonCandidates(raw);

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (typeof parsed !== "object" || parsed === null) continue;
      // Must have at least one recognisable CV field
      if (!parsed.summary && !parsed.experience && !parsed.education && !parsed.skills) continue;

      return {
        summary: typeof parsed.summary === "string" ? parsed.summary : undefined,
        experience: Array.isArray(parsed.experience)
          ? (parsed.experience as ExperienceEntry[]).filter((e) => e.title && e.company)
          : [],
        education: Array.isArray(parsed.education)
          ? (parsed.education as EducationEntry[]).filter((e) => e.degree && e.institution)
          : [],
        skills: {
          technical: Array.isArray(parsed.skills?.technical) ? parsed.skills.technical : [],
          soft: Array.isArray(parsed.skills?.soft) ? parsed.skills.soft : [],
          certifications: Array.isArray(parsed.skills?.certifications) ? parsed.skills.certifications : [],
        },
        languages: Array.isArray(parsed.languages) ? parsed.languages : [],
      };
    } catch {
      // try next candidate
    }
  }

  return null;
}

/** Generate candidate JSON strings from an AI response that may contain prose/fences */
function extractJsonCandidates(raw: string): string[] {
  const candidates: string[] = [];

  // 1. Straight parse (model obeyed the prompt perfectly)
  candidates.push(raw.trim());

  // 2. Strip any leading/trailing markdown code fences (```json … ``` or ``` … ```)
  const fenceStripped = raw
    .replace(/^```(?:json)?\s*/im, "")
    .replace(/\s*```\s*$/m, "")
    .trim();
  candidates.push(fenceStripped);

  // 3. Extract the first {...} block (handles preamble/postamble prose)
  const braceMatch = extractOutermostBraces(raw);
  if (braceMatch) candidates.push(braceMatch);

  // 4. Find a ```json ... ``` block anywhere in the text
  const fenceBlock = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceBlock?.[1]) candidates.push(fenceBlock[1].trim());

  return candidates;
}

/** Walk the string and pull out the first complete top-level {...} object */
function extractOutermostBraces(text: string): string | null {
  let start = -1;
  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (escape) { escape = false; continue; }
    if (ch === "\\") { escape = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (inString) continue;

    if (ch === "{") {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0 && start !== -1) {
        return text.slice(start, i + 1);
      }
    }
  }
  return null;
}
