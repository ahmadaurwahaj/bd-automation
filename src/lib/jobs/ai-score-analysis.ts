import { generateGeminiJsonText } from "@/lib/ai/gemini";
import type { ExtensionJobInput } from "@/lib/extension/validate-extension-job";
import {
  commonSkills,
  compactJobText,
  cleanText,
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
const AI_SCORING_MAX_RETRIES = 1;
const AI_SCORING_RETRY_DELAYS_MS = [800];

const aiScoringBuckets = new Map<string, { count: number; resetAt: number }>();

const softwareConceptRules = [
  {
    skill: "software development",
    pattern: /\b(?:software development|develop(?:ment)? and launch|design implement test and maintain|coding|programming)\b/i,
  },
  {
    skill: "software architecture",
    pattern: /\b(?:system architecture|software architecture|architecture and design|architectural designs?)\b/i,
  },
  {
    skill: "system design",
    pattern: /\b(?:system design|design patterns?|design or architecture|technical patterns?)\b/i,
  },
  {
    skill: "scalability",
    pattern: /\b(?:scalability|scalable|scaling|scale|large-scale|at scale)\b/i,
  },
  {
    skill: "reliability",
    pattern: /\b(?:reliability|reliable|resilient|availability|quality product)\b/i,
  },
  {
    skill: "software development lifecycle",
    pattern: /\b(?:software development life cycle|software development lifecycle|sdlc|full software development life cycle)\b/i,
  },
  {
    skill: "source control management",
    pattern: /\b(?:source control|version control|git)\b/i,
  },
  {
    skill: "build processes",
    pattern: /\b(?:build process|build processes|ci\/cd|continuous integration|continuous delivery)\b/i,
  },
  {
    skill: "testing",
    pattern: /\b(?:testing|test automation|unit test|code reviews?)\b/i,
  },
  {
    skill: "operations",
    pattern: /\b(?:operations experience|operational support|production operations|on-call)\b/i,
  },
  {
    skill: "distributed systems",
    pattern: /\b(?:distributed systems?|large-scale systems?|production-grade systems?)\b/i,
  },
  {
    skill: "data processing",
    pattern: /\b(?:data processing|process(?:ing)? analytics|ingest|transform|validate|data products?)\b/i,
  },
] as const;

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

function isRetryableError(error: unknown): boolean {
  if (!(error instanceof Error)) return true;
  if (error.name === "AbortError") return false;
  const msg = error.message.toLowerCase();
  if (msg.includes("429") || msg.includes("rate limit")) return true;
  if (/\b(500|502|503)\b/.test(msg)) return true;
  if (msg.includes("fetch failed") || msg.includes("network") || msg.includes("econnreset")) return true;
  if (msg.includes("gemini did not return json") || msg.includes("gemini returned an empty response")) return true;
  return true;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

function sectionBetween(text: string, startMarker: RegExp, endMarker?: RegExp) {
  const startMatch = startMarker.exec(text);
  if (!startMatch) return "";
  const start = startMatch.index;
  const rest = text.slice(start);
  if (!endMarker) return rest;
  const endMatch = endMarker.exec(rest.slice(startMatch[0].length));
  if (!endMatch) return rest;
  return rest.slice(0, startMatch[0].length + endMatch.index);
}

function softwareConceptMatches(text: string) {
  return softwareConceptRules
    .filter((rule) => rule.pattern.test(text))
    .map((rule) => rule.skill);
}

function fallbackRoleMatchLevel(family: ReturnType<typeof primaryRoleFamily>, job: ExtensionJobInput, responsibilities: string[]): JobRequirements["roleMatchLevel"] {
  if (family !== "software") return null;
  const roleText = cleanText([job.title, responsibilities.join(" ")].join(" "));
  if (/\b(?:software|fullstack|full stack|frontend|backend)\b/.test(roleText) && /\b(?:engineer|developer|development)\b/.test(roleText)) {
    return "related";
  }
  return "unknown";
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
    "- Country-specific work authorization is not interchangeable. German/EU work authorization does not satisfy U.S. citizenship, U.S. work authorization, or security clearance requirements.",
    "- If U.S. citizenship, government security screening, DoD clearance, Secret clearance, or similar wording is mandatory and the profile does not explicitly confirm it, include it in aiHardBlockers.",
    "- Put residence, relocation, onsite, hybrid, or commute requirements only in locations, remotePolicy, and hardRequirements.",
    "- If a location is onsite/hybrid and the profile is willing to relocate, treat location as conditional rather than a hard blocker.",
    "- If the job says Work Environment: Remote, remote, fully remote, or work from home without mandatory country/onsite wording, set remotePolicy to remote and do not treat the listed city as a location blocker.",
    "- Office, company, or posting location metadata is not a hard location requirement for remote jobs unless the text explicitly says the candidate must be based there.",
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
  const basicSection = sectionBetween(
    text,
    /\b(?:basic qualifications|requirements|qualifications|required qualifications)\b/i,
    /\b(?:preferred qualifications|nice to have|preferred skills|benefits|additional information)\b/i
  );
  const preferredSection = sectionBetween(
    text,
    /\b(?:preferred qualifications|nice to have|preferred skills)\b/i,
    /\b(?:benefits|additional information|about the team|about us)\b/i
  );
  const inferredRemotePolicy = job.remotePolicy ??
    (/\b(?:work environment|work location|workplace|location)\s*[:\-]\s*remote\b/i.test(text) ? "remote" : inferRemotePolicy(text));
  const hasUsCitizenshipRequirement = /\b(?:u\.?s\.?|us|united states|american)\s+citizenship\b/i.test(text) ||
    /\bcitizenship\b/i.test(text) && /\b(?:dod|secret|security|government)\s+(?:clearance|screening)\b/i.test(text);
  const hasClearanceRequirement = /\b(?:dod|secret|security|government)\s+(?:clearance|screening)\b/i.test(text) ||
    /\b(?:personnel clearance|pcl)\b/i.test(text);
  const hasGenericWorkAuthorization = /\b(?:work authorization|right to work|work permit|arbeitserlaubnis|no visa sponsorship|no sponsorship|visa)\b/i.test(text);
  const hasOnsiteRequirement = inferredRemotePolicy === "onsite" ||
    /\b(?:onsite|on-site|office based|must be based|based in|located in|relocation|commute|travel to customer sites|travel to customer)\b/i.test(text);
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
  const requiredConcepts = unique(softwareConceptMatches(basicSection || text));
  const preferredConcepts = unique(softwareConceptMatches(preferredSection).filter((skill) => !requiredConcepts.includes(skill)));
  const family = primaryRoleFamily([
    job.title,
    job.employmentType ?? "",
    foundSkills.join(" "),
    requiredConcepts.join(" "),
    preferredConcepts.join(" "),
    job.description.slice(0, 5_000),
  ].join(" "));
  const responsibilities = family === "sales"
    ? ["Sales calls", "Lead qualification", "CRM maintenance", "Customer consultation"]
    : family === "software"
      ? unique([
        ...(/\b(?:lead development|develop(?:ment)? and launch|design implement test and maintain|own well-defined features|build(?:ing)? reliable)\b/i.test(text)
          ? ["Software product development"]
          : []),
        ...(/\b(?:drive the system architecture|system architecture|architecture and design|architectural designs?)\b/i.test(text)
          ? ["System architecture and design"]
          : []),
        ...(/\b(?:scalable|scaling|at scale|large-scale)\b/i.test(text)
          ? ["Scalable systems delivery"]
          : []),
        ...(/\b(?:reliable|reliability|quality product|performance)\b/i.test(text)
          ? ["Reliable and high-quality software delivery"]
          : []),
      ])
    : [];
  const languageRequirements = unique([
    ...(/\b(?:german|deutsch)\b/i.test(text)
      ? [/\b(?:c1|very good german|sehr gutes deutsch|min\.?\s*c1)\b/i.test(text) ? "German C1" : "German"]
      : []),
    ...(/\b(?:english|englisch)\b/i.test(text) ? ["English"] : []),
  ]);
  const hardRequirements = unique([
    ...(hasUsCitizenshipRequirement
      ? ["U.S. Citizenship"]
      : []),
    ...(hasClearanceRequirement
      ? ["Ability to obtain required security clearance"]
      : []),
    ...(hasGenericWorkAuthorization && !hasUsCitizenshipRequirement
      ? ["Work authorization for Germany"]
      : []),
    ...(/\b(?:residence in germany|based in germany|wohnort.*deutschland|residence.*germany)\b/i.test(text)
      ? ["Residence in Germany"]
      : []),
    ...(/\b(?:regular onsite meetings|onsite meetings|on-site meetings|meetings in hamburg|team meetings in hamburg|attend regular onsite meetings|vor ort.*hamburg)\b/i.test(text)
      ? [`Willingness to attend regular onsite meetings in ${job.location ?? "the job location"}`]
      : []),
    ...(hasOnsiteRequirement && job.location
      ? [`Onsite in ${job.location}`]
      : []),
    ...(/\b(?:german|deutsch)\b/i.test(text) && /\b(?:c1|very good german|sehr gutes deutsch|min\.?\s*c1)\b/i.test(text)
      ? ["German C1"]
      : []),
  ]);
  const workAuthorization = unique([
    ...(hasUsCitizenshipRequirement
      ? ["U.S. Citizenship required"]
      : []),
    ...(hasGenericWorkAuthorization && !hasUsCitizenshipRequirement
      ? ["Work authorization for Germany"]
      : []),
  ]);
  const fallbackRequiredSkills = requiredSkillHints.length > 0
    ? requiredSkillHints
    : requiredConcepts.length > 0
      ? []
      : foundSkills.slice(0, 8);

  return {
    requiredSkills: unique([...fallbackRequiredSkills, ...requiredConcepts]),
    preferredSkills: unique([
      ...foundSkills.filter((skill) => !fallbackRequiredSkills.includes(skill)).slice(0, 8),
      ...preferredConcepts,
    ]),
    responsibilities,
    yearsRequired: extractExperienceYears(text),
    seniority: inferSeniority(`${job.title} ${job.description}`),
    languages: languageRequirements,
    locations: unique([job.location ?? ""].filter(Boolean)),
    remotePolicy: inferredRemotePolicy,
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
    roleMatchLevel: fallbackRoleMatchLevel(family, job, responsibilities),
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

function hasExplicitWorkAuthorizationSignal(job: ExtensionJobInput) {
  const text = cleanText(compactJobText(job));
  return /\b(?:work authorization|work authorisation|right to work|work permit|authorized to work|authorised to work|eligible to work|visa|sponsorship|no sponsorship|no visa sponsorship|citizenship|citizen|clearance|security screening|background check|government screening|residence permit|arbeitserlaubnis)\b/.test(text);
}

function isWorkAuthorizationText(value: string) {
  return /\b(?:work authorization|work authorisation|right to work|work permit|authorized to work|authorised to work|eligible to work|visa|sponsorship|citizenship|citizen|clearance|security screening|background check|government screening|residence permit|arbeitserlaubnis)\b/i.test(value);
}

function removeUnsupportedWorkAuthorization(requirements: JobRequirements, job: ExtensionJobInput): JobRequirements {
  if (hasExplicitWorkAuthorizationSignal(job)) return requirements;

  return {
    ...requirements,
    workAuthorization: [],
    hardRequirements: requirements.hardRequirements.filter((item) => !isWorkAuthorizationText(item)),
    aiHardBlockers: requirements.aiHardBlockers.filter((item) => !isWorkAuthorizationText(item)),
    warnings: requirements.warnings.filter((item) => !isWorkAuthorizationText(item)),
    scoreRationale: requirements.scoreRationale && isWorkAuthorizationText(requirements.scoreRationale)
      ? null
      : requirements.scoreRationale,
  };
}

function finalizeRequirements(requirements: JobRequirements, job: ExtensionJobInput): JobRequirements {
  return removeUnsupportedWorkAuthorization(mergeJobFactsIntoRequirements(requirements, job), job);
}

export async function getRequirements(userId: string, job: ExtensionJobInput, profile: UserScoringProfile) {
  if (process.env.AI_JOB_SCORING_ENABLED === "false") {
    const fallback = finalizeRequirements(deterministicRequirements(job), job);
    return {
      requirements: fallback,
      warnings: unique(["AI job scoring disabled; used rules fallback.", ...fallback.warnings]),
    };
  }

  if (!consumeAiScoringQuota(userId)) {
    const fallback = finalizeRequirements(deterministicRequirements(job), job);
    return {
      requirements: fallback,
      warnings: unique(["AI scoring quota reached; used rules fallback.", ...fallback.warnings]),
    };
  }

  let lastError: unknown = null;

  for (let attempt = 0; attempt <= AI_SCORING_MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), AI_SCORING_TIMEOUT_MS);

    try {
      const requirements = await extractRequirementsWithAi(job, profile, controller.signal);
      const finalized = finalizeRequirements(requirements, job);
      return {
        requirements: finalized,
        warnings: attempt > 0
          ? [...finalized.warnings, `AI extraction succeeded on retry ${attempt}.`]
          : finalized.warnings,
      };
    } catch (error) {
      lastError = error;
      console.error(`[jobs.score] AI requirement extraction failed (attempt ${attempt + 1}/${AI_SCORING_MAX_RETRIES + 1})`, {
        name: error instanceof Error ? error.name : "UnknownError",
        message: error instanceof Error ? error.message : String(error),
      });

      if (attempt < AI_SCORING_MAX_RETRIES && isRetryableError(error)) {
        await sleep(AI_SCORING_RETRY_DELAYS_MS[attempt] ?? 1_600);
        continue;
      }
      break;
    } finally {
      clearTimeout(timeout);
    }
  }

  const message = lastError instanceof Error && lastError.name === "AbortError"
    ? "AI requirement extraction timed out; used rules fallback."
    : "AI requirement extraction unavailable; used rules fallback.";

  const fallback = finalizeRequirements(deterministicRequirements(job), job);
  return {
    requirements: fallback,
    warnings: unique([message, ...fallback.warnings]),
  };
}
