import type { JobRequirements, ProfileLanguage, RoleFamily } from "@/lib/jobs/scoring-types";

const skillAliases = new Map<string, string>([
  ["frontend", "frontend"],
  ["front end", "frontend"],
  ["frontend development", "frontend"],
  ["front end development", "frontend"],
  ["frontend developer", "frontend"],
  ["frontend engineering", "frontend"],
  ["backend", "backend"],
  ["back end", "backend"],
  ["backend development", "backend"],
  ["back end development", "backend"],
  ["backend developer", "backend"],
  ["backend engineering", "backend"],
  ["fullstack", "fullstack"],
  ["full stack", "fullstack"],
  ["fullstack development", "fullstack"],
  ["full stack development", "fullstack"],
  ["senior fullstack engineer", "senior-software-engineering"],
  ["senior full stack engineer", "senior-software-engineering"],
  ["senior software engineer", "senior-software-engineering"],
  ["software engineer", "software-development"],
  ["software development", "software-development"],
  ["software engineering", "software-development"],
  ["software development lifecycle", "software-development-lifecycle"],
  ["software development life cycle", "software-development-lifecycle"],
  ["sdlc", "software-development-lifecycle"],
  ["source control", "source-control"],
  ["source control management", "source-control"],
  ["version control", "source-control"],
  ["code review", "code-review"],
  ["code reviews", "code-review"],
  ["coding standards", "coding-standards"],
  ["build process", "build-processes"],
  ["build processes", "build-processes"],
  ["testing", "testing"],
  ["operations", "operations"],
  ["scaling", "scalability"],
  ["scalability", "scalability"],
  ["scalable systems", "scalability"],
  ["reliability", "reliability"],
  ["reliable systems", "reliability"],
  ["distributed systems", "distributed-systems"],
  ["large-scale distributed systems", "distributed-systems"],
  ["data processing", "data-processing"],
  ["processing analytics at scale", "data-processing"],
  ["problem-solving", "problem solving"],
  ["stakeholder management", "stakeholder-management"],
  ["stakeholder communication", "stakeholder-management"],
  ["requirements engineering", "requirements-engineering"],
  ["requirement engineering", "requirements-engineering"],
  ["software architecture", "software-architecture"],
  ["architecture", "software-architecture"],
  ["system architecture", "software-architecture"],
  ["system architecture design", "software-architecture"],
  ["architecture design", "software-architecture"],
  ["system design", "system-design"],
  ["systems design", "system-design"],
  ["complex software systems", "system-design"],
  ["technical decisions", "system-design"],
  ["team leadership", "team-leadership"],
  ["agile methodologies", "agile-methodologies"],
  ["reactjs", "react"],
  ["react.js", "react"],
  ["nodejs", "node"],
  ["node.js", "node"],
  ["typescript", "typescript"],
  ["ts", "typescript"],
  ["javascript", "javascript"],
  ["js", "javascript"],
  ["postgres", "postgresql"],
  ["postgresql", "postgresql"],
  ["amazon web services", "aws"],
  ["aws", "aws"],
  ["csharp", "c#"],
  ["c#", "c#"],
  [".net", ".net"],
  ["dotnet", ".net"],
]);

const impliedSkills = new Map<string, string[]>([
  ["senior-software-engineering", ["fullstack", "frontend", "backend", "software-development", "software-architecture", "system-design", "requirements-engineering", "stakeholder-management"]],
  ["fullstack", ["frontend", "backend", "software-development"]],
  ["frontend", ["software-development"]],
  ["backend", ["software-development"]],
  ["software-architecture", ["system-design", "software-development"]],
  ["system-design", ["software-development"]],
  ["software-development-lifecycle", ["software-development", "testing", "source-control"]],
  ["distributed-systems", ["system-design", "scalability", "reliability", "software-development"]],
  ["scalability", ["system-design"]],
  ["reliability", ["system-design"]],
  ["data-processing", ["backend", "software-development"]],
  ["requirements-engineering", ["stakeholder-management", "software-development"]],
  ["stakeholder-management", ["team-leadership"]],
  ["team-leadership", ["stakeholder-management"]],
  ["agile-methodologies", ["requirements-engineering", "stakeholder-management"]],
  ["react", ["frontend", "software-development"]],
  ["next.js", ["frontend", "backend", "fullstack", "software-development"]],
  ["node", ["backend", "software-development"]],
  ["typescript", ["frontend", "backend", "software-development"]],
  ["javascript", ["frontend", "backend", "software-development"]],
  ["postgresql", ["backend", "software-development"]],
  ["problem solving", ["problem-solving", "system-design"]],
]);

export const commonSkills = [
  "React", "TypeScript", "JavaScript", "Node.js", "Next.js", "Vue", "Angular", "Python", "Java",
  "C#", ".NET", "PHP", "Laravel", "Golang", "Ruby", "Rails", "AWS", "Azure", "GCP", "Docker",
  "Kubernetes", "PostgreSQL", "MySQL", "MongoDB", "Redis", "GraphQL", "REST", "CI/CD",
  "Terraform", "Salesforce", "SAP", "Excel", "SQL", "Figma", "UX", "SEO",
];

const roleFamilies = {
  software: [
    "software", "fullstack", "full stack", "frontend", "front end", "backend", "back end",
    "developer", "engineer", "programmer", "devops", "platform", "web developer",
  ],
  sales: [
    "sales", "setter", "closer", "vertrieb", "akquise", "cold calling", "opening call",
    "setting call", "telefonakquise", "customer acquisition", "sales representative", "berater", "beratung",
  ],
  marketing: ["marketing", "seo", "content", "campaign", "performance marketing", "growth"],
  product: ["product manager", "product owner", "produktmanager"],
  design: ["designer", "ux", "ui", "figma"],
  finance: ["finance", "accounting", "buchhaltung", "controller"],
  operations: ["operations", "admin", "assistant", "office manager", "coordination"],
} as const satisfies Record<RoleFamily, string[]>;

export function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function cleanText(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9+#.äöüß\s-]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function unique(values: string[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values.map((item) => item.trim()).filter(Boolean)) {
    const key = cleanText(value);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(value);
    }
  }
  return result;
}

const countryAliasGroups = [
  ["germany", "deutschland"],
  ["united states", "united states of america", "usa", "u s", "us"],
  ["united kingdom", "uk", "great britain", "england"],
  ["canada"],
  ["switzerland", "schweiz", "suisse"],
  ["austria", "österreich", "osterreich"],
  ["netherlands", "nederland"],
  ["france"],
  ["spain", "españa", "espana"],
  ["italy", "italia"],
  ["poland"],
  ["portugal"],
  ["ireland"],
  ["denmark"],
  ["sweden"],
  ["norway"],
  ["finland"],
  ["belgium"],
  ["luxembourg"],
  ["australia"],
  ["new zealand"],
].map((group) => group.map(cleanText));

function countryAliasGroup(value: string) {
  const clean = cleanText(value);
  if (!clean) return null;
  return countryAliasGroups.find((group) => group.some((alias) => {
    if (clean === alias) return true;
    if (alias.length <= 2) return false;
    return clean.includes(alias);
  })) ?? null;
}

export function locationsMatch(profileLocation: string, jobLocation: string) {
  const profileClean = cleanText(profileLocation);
  const jobClean = cleanText(jobLocation);
  if (!profileClean || !jobClean) return false;

  const profileCountry = countryAliasGroup(profileClean);
  const jobCountry = countryAliasGroup(jobClean);
  if (profileCountry || jobCountry) {
    return Boolean(profileCountry && jobCountry && profileCountry === jobCountry);
  }

  return jobClean.includes(profileClean) || profileClean.includes(jobClean);
}

export function anyLocationMatches(profileLocations: string[], jobLocations: string[]) {
  return jobLocations.some((jobLocation) => {
    return profileLocations.some((profileLocation) => locationsMatch(profileLocation, jobLocation));
  });
}

export function hasMandatoryLocationRequirement(requirements: Pick<JobRequirements, "hardRequirements" | "locations" | "remotePolicy">) {
  const text = cleanText([
    ...requirements.hardRequirements,
    ...requirements.locations,
    requirements.remotePolicy ?? "",
  ].join(" "));

  return /regular onsite|onsite meetings|on-site meetings|vor ort|anwesenheit|residence in|resident in|wohnort|must be based|based in|must reside|reside in|located in|eligible to work in|authorized to work in|attend.*meetings|meetings.*office/.test(text);
}

export function canonical(value: string) {
  const normalized = cleanText(value).replace(/\s+/g, " ");
  const compact = normalized.replace(/[\s-]/g, "");
  return skillAliases.get(normalized) ?? skillAliases.get(compact) ?? normalized;
}

export function expandCanonicalSkills(values: string[]) {
  const expanded = new Set<string>();
  const addSkill = (skill: string) => {
    if (expanded.has(skill)) return;
    expanded.add(skill);
    for (const implied of impliedSkills.get(skill) ?? []) {
      addSkill(implied);
    }
  };

  for (const value of values) {
    addSkill(canonical(value));
  }

  return expanded;
}

export function includesPhrase(haystack: string, phrase: string) {
  const needle = cleanText(phrase);
  if (!needle) return false;
  return cleanText(haystack).includes(needle);
}

function roleFamilyScore(text: string, family: RoleFamily) {
  const clean = cleanText(text);
  return roleFamilies[family].reduce((score, keyword) => {
    return includesPhrase(clean, keyword) ? score + 1 : score;
  }, 0);
}

export function primaryRoleFamily(text: string) {
  return (Object.keys(roleFamilies) as RoleFamily[])
    .map((family) => ({ family, score: roleFamilyScore(text, family) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)[0]?.family ?? null;
}

export function normalizeRoleFamily(value: JobRequirements["profileRoleFamily"]): RoleFamily | null {
  if (!value || value === "other") return null;
  return value;
}

export function normalizeLanguage(value: string) {
  const clean = cleanText(value);
  if (/\b(?:german|deutsch)\b/.test(clean)) return "german";
  if (/\b(?:english|englisch)\b/.test(clean)) return "english";
  if (/\b(?:french|französisch)\b/.test(clean)) return "french";
  if (/\b(?:spanish|spanisch)\b/.test(clean)) return "spanish";
  return clean.replace(/\b(?:c1|c2|b1|b2|a1|a2|native|fluent|professional|good|very good)\b/g, "").trim();
}

export function normalizeLanguageLevel(value: string | null | undefined) {
  if (!value) return null;
  const clean = cleanText(value);
  const explicit = clean.match(/\b(a1|a2|b1|b2|c1|c2)\b/)?.[1];
  if (explicit) return explicit.toUpperCase();
  if (/\b(?:native|mother tongue|muttersprache)\b/.test(clean)) return "C2";
  if (/\b(?:fluent|business fluent|verhandlungssicher)\b/.test(clean)) return "C1";
  if (/\b(?:professional|very good|good|fortgeschritten)\b/.test(clean)) return "B2";
  if (/\b(?:conversational|intermediate|basic conversation)\b/.test(clean)) return "B1";
  if (/\b(?:basic|beginner|grundkenntnisse)\b/.test(clean)) return "A2";
  return null;
}

export function languageLevelRank(level: string | null | undefined) {
  const normalized = normalizeLanguageLevel(level);
  if (!normalized) return null;
  const ranks: Record<string, number> = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
  return ranks[normalized] ?? null;
}

export function parseLanguageRequirement(value: string): ProfileLanguage {
  return {
    language: normalizeLanguage(value),
    level: normalizeLanguageLevel(value),
  };
}

export function roleFamilyLabel(family: RoleFamily | null) {
  if (!family) return "unknown";
  if (family === "software") return "software engineering";
  return family;
}

export function blendAiScore(ruleScore: number, aiScore: number | null | undefined, aiWeight = 0.55) {
  if (aiScore == null) return clampScore(ruleScore);
  return clampScore(ruleScore * (1 - aiWeight) + aiScore * aiWeight);
}

export function overlapScore(matched: number, total: number, neutral = 60) {
  if (total === 0) return neutral;
  return clampScore((matched / total) * 100);
}

export function extractExperienceYears(text: string) {
  const matches = [...text.matchAll(/(\d{1,2})\+?\s*(?:years|year|yrs|yr|jahre|jahr|berufserfahrung)/gi)];
  if (matches.length === 0) return null;
  return Math.max(...matches.map((match) => Number(match[1])).filter(Number.isFinite));
}

export function inferSeniority(text: string): JobRequirements["seniority"] {
  const clean = cleanText(text);
  if (/\b(?:chief|head|director|vp|executive|geschäftsführer)\b/.test(clean)) return "executive";
  if (/\b(?:staff|principal|architect)\b/.test(clean)) return "staff";
  if (/\b(?:lead|team lead|leiter)\b/.test(clean)) return "lead";
  if (/\b(?:senior|sr\.?|experienced|expert|experte)\b/.test(clean)) return "senior";
  if (/\b(?:junior|entry|graduate|trainee|werkstudent)\b/.test(clean)) return "junior";
  if (/\b(?:mid|professional|intermediate)\b/.test(clean)) return "mid";
  return null;
}

export function inferRemotePolicy(text: string): JobRequirements["remotePolicy"] {
  const clean = cleanText(text);
  if (/\b(?:hybrid|teilremote|part remote)\b/.test(clean)) return "hybrid";
  if (/\b(?:remote|homeoffice|home office|work from home|100% remote)\b/.test(clean)) return "remote";
  if (/\b(?:onsite|on site|on-site|vor ort|office based|büro)\b/.test(clean)) return "onsite";
  if (/\b(?:flexible|flexibel)\b/.test(clean)) return "flexible";
  return null;
}

export function inferEmploymentTypes(text: string) {
  const clean = cleanText(text);
  const result: string[] = [];
  if (/\b(?:full[ -]?time|vollzeit)\b/.test(clean)) result.push("full-time");
  if (/\b(?:part[ -]?time|teilzeit)\b/.test(clean)) result.push("part-time");
  if (/\b(?:contract|contractor|freelance|freiberuflich)\b/.test(clean)) result.push("contract");
  if (/\b(?:internship|praktikum)\b/.test(clean)) result.push("internship");
  return result;
}

export function parseProfileLanguages(value: unknown) {
  return parseProfileLanguageEntries(value).map((entry) => entry.level ? `${entry.language} ${entry.level}` : entry.language);
}

export function parseProfileLanguageEntries(value: unknown): ProfileLanguage[] {
  if (!Array.isArray(value)) return [];
  const entries = value.flatMap((entry): ProfileLanguage[] => {
    if (typeof entry === "string") return [parseLanguageRequirement(entry)];
    if (typeof entry === "object" && entry !== null && "language" in entry) {
      const record = entry as { language?: unknown; level?: unknown };
      return [{
        language: normalizeLanguage(String(record.language ?? "")),
        level: normalizeLanguageLevel(typeof record.level === "string" ? record.level : null),
      }];
    }
    return [];
  }).filter((entry) => entry.language);

  const seen = new Set<string>();
  const result: ProfileLanguage[] = [];
  for (const entry of entries) {
    const key = `${entry.language}:${entry.level ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(entry);
  }
  return result;
}

export function languageMeetsRequirement(profileLanguage: ProfileLanguage, requirement: ProfileLanguage) {
  if (profileLanguage.language !== requirement.language) return false;
  const requiredRank = languageLevelRank(requirement.level);
  if (requiredRank == null) return true;
  const profileRank = languageLevelRank(profileLanguage.level);
  return profileRank != null && profileRank >= requiredRank;
}

export function compactJobText(job: {
  title: string;
  company: string;
  location?: string | null;
  remotePolicy?: string | null;
  employmentType?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string | null;
  salaryPeriod?: string | null;
  description: string;
}, maxLength = 45_000) {
  return [
    `Title: ${job.title}`,
    `Company: ${job.company}`,
    `Location: ${job.location ?? "Unknown"}`,
    `Remote policy: ${job.remotePolicy ?? "Unknown"}`,
    `Employment type: ${job.employmentType ?? "Unknown"}`,
    `Salary: ${job.salaryMin ?? ""}${job.salaryMax ? ` - ${job.salaryMax}` : ""} ${job.salaryCurrency ?? ""} ${job.salaryPeriod ?? ""}`.trim(),
    "",
    "Description:",
    job.description,
  ].join("\n").slice(0, maxLength);
}
