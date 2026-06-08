import { generateGeminiJsonText } from "@/lib/ai/gemini";
import type { ExtensionJobInput } from "@/lib/extension/validate-extension-job";
import {
  commonSkills,
  compactJobText,
  extractExperienceYears,
  includesPhrase,
  inferEmploymentTypes,
  inferRemotePolicy,
  inferSeniority,
  primaryRoleFamily,
  unique,
} from "@/lib/jobs/scoring-normalization";
import {
  jobRequirementsJsonShape,
  jobRequirementsSchema,
  type JobRequirements,
  type UserScoringProfile,
} from "@/lib/jobs/scoring-types";

const AI_SCORING_TIMEOUT_MS = 18_000;
const AI_SCORING_WINDOW_MS = 60_000;
const AI_SCORING_MAX_PER_WINDOW = 8;

const aiScoringBuckets = new Map<string, { count: number; resetAt: number }>();

function consumeAiScoringQuota(userId: string) {
  const now = Date.now();

  for (const [key, bucket] of aiScoringBuckets) {
    if (bucket.resetAt <= now) aiScoringBuckets.delete(key);
  }

  const current = aiScoringBuckets.get(userId);
  if (!current || current.resetAt <= now) {
    aiScoringBuckets.set(userId, { count: 1, resetAt: now + AI_SCORING_WINDOW_MS });
    return true;
  }

  if (current.count >= AI_SCORING_MAX_PER_WINDOW) return false;
  current.count += 1;
  return true;
}

function extractJsonObject(text: string) {
  const withoutFence = text
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();

  try {
    return JSON.parse(withoutFence);
  } catch {
    const start = withoutFence.indexOf("{");
    const end = withoutFence.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) throw new Error("Gemini did not return JSON");
    return JSON.parse(withoutFence.slice(start, end + 1));
  }
}

function compactProfileForAi(profile: UserScoringProfile) {
  return {
    currentRole: profile.currentRole,
    targetRoles: profile.targetRoles,
    yearsExperience: profile.yearsExperience,
    technicalSkills: profile.technicalSkills,
    softSkills: profile.softSkills,
    languages: profile.languages,
    certifications: profile.certifications,
    targetLocations: profile.targetLocations,
    city: profile.city,
    country: profile.country,
    remotePreference: profile.remotePreference,
    preferredContractType: profile.preferredContractType,
    salaryExpectationMin: profile.salaryExpectationMin,
    salaryExpectationMax: profile.salaryExpectationMax,
    salaryExpectationCurrency: profile.salaryExpectationCurrency,
    requiresSponsorship: profile.requiresSponsorship,
    willingToRelocate: profile.willingToRelocate,
    workPermit: profile.workPermit,
    rightToWork: profile.rightToWork,
    baseCVExcerpt: profile.baseCVText?.slice(0, 4_000) ?? null,
  };
}

function buildRequirementsPrompt(job: ExtensionJobInput, profile: UserScoringProfile) {
  return [
    "Extract normalized requirements and compare this user profile against the job for a deterministic job-match scoring engine.",
    "Return only valid JSON. Do not wrap it in markdown.",
    "",
    "Rules:",
    "- Extract requirements only from the provided job payload.",
    "- Do not invent missing data.",
    "- Use the profile only for match analysis fields, not for inventing job requirements.",
    "- Separate required skills from preferred/nice-to-have skills.",
    "- requiredSkills and preferredSkills must contain only professional capabilities, tools, technologies, methods, and domain skills.",
    "- Do not put languages, language levels, work authorization, visa/sponsorship, residence, relocation, onsite location, or certifications into requiredSkills unless the certification is also listed in mustHaveCertifications.",
    "- Put languages and language levels only in languages and hardRequirements.",
    "- Put work authorization, right-to-work, visa, and sponsorship requirements only in workAuthorization and hardRequirements.",
    "- Put residence, relocation, onsite, hybrid, or commute requirements only in locations, remotePolicy, and hardRequirements.",
    "- If the role requires both frontend and backend development, include those requirements clearly; a fullstack profile can satisfy both.",
    "- Normalize role concepts intelligently: fullstack includes frontend and backend, frontend includes UI/client development, backend includes API/server/database development.",
    "- Determine profileRoleFamily and jobRoleFamily semantically. Use software, sales, marketing, product, design, finance, operations, or other.",
    "- Determine roleMatchLevel as exact, related, transferable, mismatch, or unknown.",
    "- Identify matchedSkills, missingRequiredSkills, transferableSkills, and aiHardBlockers by comparing the profile to the job.",
    "- recommendedBreakdown should be a reasoned 0-100 sub-score suggestion. Do not inflate scores for remote/location/language if roleMatchLevel is mismatch.",
    "- Treat language, location, certification, onsite, work authorization, and license requirements as hard requirements when wording is mandatory.",
    "- Preserve salary period as annual, monthly, or hourly when present.",
    "- Use null for unavailable scalar fields and [] for unavailable arrays.",
    "",
    "JSON shape:",
    JSON.stringify(jobRequirementsJsonShape),
    "",
    "Profile:",
    JSON.stringify(compactProfileForAi(profile), null, 2),
    "",
    "Job payload:",
    compactJobText(job),
  ].join("\n");
}

async function extractRequirementsWithAi(job: ExtensionJobInput, profile: UserScoringProfile, signal?: AbortSignal) {
  if (process.env.AI_JOB_SCORING_ENABLED === "false") {
    throw new Error("AI job scoring is disabled");
  }

  const raw = await generateGeminiJsonText({
    prompt: buildRequirementsPrompt(job, profile),
    modelEnvVar: "GEMINI_JOB_SCORING_MODEL",
    defaultModel: "gemini-3.1-flash-lite",
    signal,
  });

  return jobRequirementsSchema.parse(extractJsonObject(raw));
}

function deterministicRequirements(job: ExtensionJobInput): JobRequirements {
  const text = compactJobText(job);
  const foundSkills = commonSkills.filter((skill) => {
    if (skill === "Golang") return /\b(?:golang|go developer|go engineer|go programming|go language)\b/i.test(text);
    if (skill === "SAP") return /\bSAP\b/.test(text);
    if (skill === "REST") return /\bREST(?:ful)?\b/.test(text);
    if (skill === "SQL") return /\bSQL\b/.test(text);
    if (skill === "UX") return /\bUX\b/.test(text);
    return includesPhrase(text, skill);
  });
  const requiredSkillHints = foundSkills.filter((skill) => {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:required|must|muss|erforderlich|needed|need).{0,120}${escaped}`, "i").test(text);
  });
  const family = primaryRoleFamily([
    job.title,
    job.employmentType ?? "",
    foundSkills.join(" "),
    job.description.slice(0, 5_000),
  ].join(" "));
  const responsibilities = family === "sales"
    ? ["Sales calls", "Lead qualification", "CRM maintenance", "Customer consultation"]
    : [];
  const languageRequirements = unique([
    ...(/\b(?:german|deutsch)\b/i.test(text)
      ? [/\b(?:c1|very good german|sehr gutes deutsch|min\.?\s*c1)\b/i.test(text) ? "German C1" : "German"]
      : []),
    ...(/\b(?:english|englisch)\b/i.test(text) ? ["English"] : []),
  ]);
  const hardRequirements = unique([
    ...(/\b(?:work authorization|right to work|work permit|arbeitserlaubnis|no visa sponsorship|no sponsorship|visa)\b/i.test(text)
      ? ["Work authorization for Germany"]
      : []),
    ...(/\b(?:residence in germany|based in germany|wohnort.*deutschland|residence.*germany)\b/i.test(text)
      ? ["Residence in Germany"]
      : []),
    ...(/\b(?:regular onsite meetings|onsite meetings|on-site meetings|meetings in hamburg|team meetings in hamburg|attend regular onsite meetings|vor ort.*hamburg)\b/i.test(text)
      ? [`Willingness to attend regular onsite meetings in ${job.location ?? "the job location"}`]
      : []),
    ...(/\b(?:german|deutsch)\b/i.test(text) && /\b(?:c1|very good german|sehr gutes deutsch|min\.?\s*c1)\b/i.test(text)
      ? ["German C1"]
      : []),
  ]);
  const workAuthorization = unique([
    ...(/\b(?:work authorization|right to work|work permit|arbeitserlaubnis|no visa sponsorship|no sponsorship|visa)\b/i.test(text)
      ? ["Work authorization for Germany"]
      : []),
  ]);

  return {
    requiredSkills: unique(requiredSkillHints.length > 0 ? requiredSkillHints : foundSkills.slice(0, 8)),
    preferredSkills: unique(foundSkills.filter((skill) => !requiredSkillHints.includes(skill)).slice(0, 8)),
    responsibilities,
    yearsRequired: extractExperienceYears(text),
    seniority: inferSeniority(`${job.title} ${job.description}`),
    languages: languageRequirements,
    locations: unique([job.location ?? ""].filter(Boolean)),
    remotePolicy: job.remotePolicy ?? inferRemotePolicy(text),
    employmentTypes: unique([job.employmentType ?? "", ...inferEmploymentTypes(text)].filter(Boolean)),
    salary: job.salaryMin || job.salaryMax
      ? {
        min: job.salaryMin,
        max: job.salaryMax,
        currency: job.salaryCurrency ?? null,
        period: job.salaryPeriod ?? null,
      }
      : null,
    mustHaveCertifications: [],
    workAuthorization,
    hardRequirements,
    profileRoleFamily: null,
    jobRoleFamily: family ?? null,
    roleMatchLevel: null,
    matchedSkills: [],
    missingRequiredSkills: [],
    transferableSkills: [],
    aiHardBlockers: [],
    recommendedBreakdown: null,
    scoreRationale: null,
    confidence: 55,
    warnings: ["AI requirement extraction unavailable; used rules fallback."],
  };
}

function mergeJobFactsIntoRequirements(requirements: JobRequirements, job: ExtensionJobInput): JobRequirements {
  return {
    ...requirements,
    locations: unique([...(requirements.locations ?? []), job.location ?? ""].filter(Boolean)),
    remotePolicy: requirements.remotePolicy ?? job.remotePolicy ?? inferRemotePolicy(compactJobText(job)),
    employmentTypes: unique([...(requirements.employmentTypes ?? []), job.employmentType ?? ""].filter(Boolean)),
    salary: requirements.salary ?? (
      job.salaryMin || job.salaryMax
        ? {
          min: job.salaryMin,
          max: job.salaryMax,
          currency: job.salaryCurrency ?? null,
          period: job.salaryPeriod ?? null,
        }
        : null
    ),
  };
}

export async function getRequirements(userId: string, job: ExtensionJobInput, profile: UserScoringProfile) {
  if (!consumeAiScoringQuota(userId)) {
    const fallback = deterministicRequirements(job);
    return {
      requirements: fallback,
      warnings: unique(["AI scoring quota reached; used rules fallback.", ...fallback.warnings]),
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AI_SCORING_TIMEOUT_MS);

  try {
    const requirements = await extractRequirementsWithAi(job, profile, controller.signal);
    return {
      requirements: mergeJobFactsIntoRequirements(requirements, job),
      warnings: requirements.warnings,
    };
  } catch (error) {
    const message = error instanceof Error && error.name === "AbortError"
      ? "AI requirement extraction timed out; used rules fallback."
      : "AI requirement extraction unavailable; used rules fallback.";

    console.error("[jobs.score] AI requirement extraction failed", {
      name: error instanceof Error ? error.name : "UnknownError",
      message: error instanceof Error ? error.message : String(error),
    });

    const fallback = deterministicRequirements(job);
    return {
      requirements: fallback,
      warnings: unique([message, ...fallback.warnings]),
    };
  } finally {
    clearTimeout(timeout);
  }
}
