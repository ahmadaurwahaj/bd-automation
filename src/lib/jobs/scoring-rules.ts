import type { ExtensionJobInput } from "@/lib/extension/validate-extension-job";
import { hardRequirementGapReasons } from "@/lib/jobs/hard-requirement-gates";
import { skillOnlyRequirements } from "@/lib/jobs/requirement-classification";
import {
  blendAiScore,
  canonical,
  clampScore,
  cleanText,
  expandCanonicalSkills,
  anyLocationMatches,
  hasMandatoryLocationRequirement,
  includesPhrase,
  inferSeniority,
  normalizeRoleFamily,
  overlapScore,
  parseLanguageRequirement,
  languageMeetsRequirement,
  primaryRoleFamily,
  roleFamilyLabel,
  unique,
} from "@/lib/jobs/scoring-normalization";
import type { HardRequirementGate, JobRequirements, MatchBreakdown, UserScoringProfile } from "@/lib/jobs/scoring-types";

export function scoreSkills(profile: UserScoringProfile, requirements: JobRequirements) {
  const profileSkills = expandCanonicalSkills([
    ...profile.technicalSkills,
    ...profile.softSkills,
    profile.currentRole ?? "",
  ]);
  const required = skillOnlyRequirements(requirements.requiredSkills).map(canonical);
  const preferred = skillOnlyRequirements(requirements.preferredSkills).map(canonical).filter((skill) => !required.includes(skill));
  const matchedSkillTerms = skillOnlyRequirements(requirements.matchedSkills);
  const missingSkillTerms = skillOnlyRequirements(requirements.missingRequiredSkills);
  const aiMatched = expandCanonicalSkills(matchedSkillTerms);
  const aiMissing = unique(missingSkillTerms).map(canonical);

  const matchedRequired = required.filter((skill) => profileSkills.has(skill) || aiMatched.has(skill));
  const matchedPreferred = preferred.filter((skill) => profileSkills.has(skill) || aiMatched.has(skill));
  const missingRequired = unique([
    ...required.filter((skill) => !matchedRequired.includes(skill)),
    ...aiMissing,
  ]);

  if (required.length === 0 && preferred.length === 0) {
    return { score: 60, matched: [], missing: [] };
  }

  const deterministicRequiredScore = overlapScore(matchedRequired.length, required.length, 65);
  const aiComparedTotal = matchedSkillTerms.length + missingSkillTerms.length;
  const aiRequiredScore = aiComparedTotal > 0
    ? overlapScore(matchedSkillTerms.length, aiComparedTotal, 65)
    : null;
  const requiredScore = aiRequiredScore === null
    ? deterministicRequiredScore
    : Math.min(deterministicRequiredScore, aiRequiredScore);
  const preferredScore = overlapScore(matchedPreferred.length, preferred.length, 70);
  const score = required.length > 0
    ? blendAiScore(clampScore(requiredScore * 0.78 + preferredScore * 0.22), requirements.recommendedBreakdown?.skills, missingRequired.length > 0 ? 0.10 : 0.15)
    : preferredScore;

  return {
    score,
    matched: unique([...matchedRequired, ...matchedPreferred, ...matchedSkillTerms.map(canonical)]),
    missing: missingRequired,
  };
}

function profileRoleText(profile: UserScoringProfile) {
  return [
    profile.currentRole ?? "",
    ...profile.targetRoles,
    ...profile.technicalSkills,
    profile.baseCVText?.slice(0, 3_000) ?? "",
  ].join(" ");
}

function jobRoleText(job: ExtensionJobInput, requirements: JobRequirements) {
  return [
    job.title,
    job.employmentType ?? "",
    requirements.responsibilities.join(" "),
    skillOnlyRequirements(requirements.requiredSkills).join(" "),
    skillOnlyRequirements(requirements.preferredSkills).join(" "),
    job.description.slice(0, 5_000),
  ].join(" ");
}

export function scoreRole(profile: UserScoringProfile, job: ExtensionJobInput, requirements: JobRequirements) {
  const roleText = cleanText([job.title, ...requirements.responsibilities].join(" "));
  const roles = unique([...profile.targetRoles, profile.currentRole ?? ""]);
  const profileFamily = normalizeRoleFamily(requirements.profileRoleFamily) ?? primaryRoleFamily(profileRoleText(profile));
  const jobFamily = normalizeRoleFamily(requirements.jobRoleFamily) ?? primaryRoleFamily(jobRoleText(job, requirements));
  const familyMismatch = Boolean(profileFamily && jobFamily && profileFamily !== jobFamily);

  if (familyMismatch) {
    return { score: 0, matched: false, profileFamily, jobFamily, familyMismatch };
  }

  if (requirements.roleMatchLevel === "mismatch") {
    return { score: blendAiScore(25, requirements.recommendedBreakdown?.role, 0.15), matched: false, profileFamily, jobFamily, familyMismatch };
  }

  if (requirements.roleMatchLevel === "exact") {
    return { score: blendAiScore(96, requirements.recommendedBreakdown?.role, 0.20), matched: true, profileFamily, jobFamily, familyMismatch };
  }

  if (requirements.roleMatchLevel === "related") {
    return { score: blendAiScore(88, requirements.recommendedBreakdown?.role, 0.20), matched: true, profileFamily, jobFamily, familyMismatch };
  }

  if (requirements.roleMatchLevel === "transferable") {
    return { score: blendAiScore(64, requirements.recommendedBreakdown?.role, 0.15), matched: false, profileFamily, jobFamily, familyMismatch };
  }

  if (roles.length === 0) return { score: 60, matched: false, profileFamily, jobFamily, familyMismatch };

  const exact = roles.some((role) => includesPhrase(roleText, role));
  if (exact) return { score: 100, matched: true, profileFamily, jobFamily, familyMismatch };

  if (profileFamily === "software" && jobFamily === "software") {
    const profileSkillSet = expandCanonicalSkills([...profile.technicalSkills, profile.currentRole ?? ""]);
    const jobSkillSet = expandCanonicalSkills([
      job.title,
      ...requirements.requiredSkills,
      ...requirements.preferredSkills,
      ...requirements.responsibilities,
    ]);
    const softwareOverlap = [...jobSkillSet].filter((skill) => profileSkillSet.has(skill));
    if (softwareOverlap.includes("fullstack") || (softwareOverlap.includes("frontend") && softwareOverlap.includes("backend"))) {
      return { score: blendAiScore(95, requirements.recommendedBreakdown?.role, 0.20), matched: true, profileFamily, jobFamily, familyMismatch };
    }
    if (softwareOverlap.includes("frontend") || softwareOverlap.includes("backend") || softwareOverlap.includes("software-development")) {
      return { score: blendAiScore(82, requirements.recommendedBreakdown?.role, 0.20), matched: true, profileFamily, jobFamily, familyMismatch };
    }
  }

  const roleWords = new Set(roleText.split(" ").filter((word) => word.length >= 4));
  const bestOverlap = Math.max(...roles.map((role) => {
    const words = cleanText(role).split(" ").filter((word) => word.length >= 4);
    if (words.length === 0) return 0;
    return words.filter((word) => roleWords.has(word)).length / words.length;
  }));

  const score = bestOverlap >= 0.5 ? 72 : 35;
  return { score: blendAiScore(score, requirements.recommendedBreakdown?.role, 0.15), matched: bestOverlap >= 0.5, profileFamily, jobFamily, familyMismatch };
}

const seniorityRank: Record<NonNullable<JobRequirements["seniority"]>, number> = {
  junior: 1,
  mid: 2,
  senior: 3,
  lead: 4,
  staff: 5,
  executive: 6,
};

function seniorityFromYears(yearsExperience: number | null): JobRequirements["seniority"] {
  if (yearsExperience == null) return null;
  if (yearsExperience >= 12) return "staff";
  if (yearsExperience >= 8) return "lead";
  if (yearsExperience >= 5) return "senior";
  if (yearsExperience >= 2) return "mid";
  return "junior";
}

function profileSeniority(profile: UserScoringProfile): JobRequirements["seniority"] {
  const text = `${profile.currentRole ?? ""} ${profile.baseCVText?.slice(0, 5_000) ?? ""}`;
  const inferred = inferSeniority(text);
  const fromYears = seniorityFromYears(profile.yearsExperience);
  if (!inferred) return fromYears;
  if (!fromYears) return inferred;
  return seniorityRank[fromYears] > seniorityRank[inferred] ? fromYears : inferred;
}

export function scoreSeniority(profile: UserScoringProfile, requirements: JobRequirements) {
  if (!requirements.seniority) return 65;
  const profileLevel = profileSeniority(profile);
  if (!profileLevel) return 60;

  const profileRank = seniorityRank[profileLevel];
  const requiredRank = seniorityRank[requirements.seniority];
  if (profileRank === requiredRank) return 100;
  if (profileRank > requiredRank) return profileRank - requiredRank >= 3 ? 68 : 82;

  const rankGap = requiredRank - profileRank;
  const meetsExplicitExperience = requirements.yearsRequired != null &&
    profile.yearsExperience != null &&
    profile.yearsExperience >= requirements.yearsRequired;

  if (requirements.seniority !== "executive" && meetsExplicitExperience) {
    if (rankGap === 1) return 88;
    if (rankGap === 2) return 78;
  }

  return Math.max(25, 100 - rankGap * 28);
}

export function scoreExperience(profile: UserScoringProfile, requirements: JobRequirements) {
  if (requirements.yearsRequired == null || requirements.yearsRequired === 0) return 65;
  if (profile.yearsExperience == null) return 55;
  if (profile.yearsExperience >= requirements.yearsRequired) return 100;
  return Math.max(20, Math.round((profile.yearsExperience / requirements.yearsRequired) * 100));
}

export function scoreLocation(profile: UserScoringProfile, requirements: JobRequirements) {
  const remotePreference = profile.remotePreference?.toLowerCase() ?? null;
  const remotePolicy = requirements.remotePolicy;
  const targetLocations = unique([
    ...profile.targetLocations,
    profile.city ?? "",
    profile.country ?? "",
  ]).map(cleanText);
  const jobLocations = requirements.locations.map(cleanText);
  const hasExplicitLocationRequirement = hasMandatoryLocationRequirement(requirements) ||
    remotePolicy === "onsite" ||
    remotePolicy === "hybrid";
  const exactLocationMatch = jobLocations.length === 0 ||
    targetLocations.length === 0 ||
    anyLocationMatches(targetLocations, jobLocations);
  const relocationCompatible = hasExplicitLocationRequirement &&
    jobLocations.length > 0 &&
    !exactLocationMatch &&
    Boolean(profile.willingToRelocate);

  const remoteCompatible = !remotePreference ||
    remotePreference === "flexible" ||
    remotePolicy === "remote" ||
    remotePolicy === remotePreference ||
    (remotePreference === "hybrid" && remotePolicy === "flexible");

  const locationCompatible = exactLocationMatch || relocationCompatible;

  if (relocationCompatible) return requirements.remotePolicy === "onsite" ? 75 : 82;
  if (hasExplicitLocationRequirement && jobLocations.length > 0 && !locationCompatible) return 0;
  if (remotePolicy === "remote" && !hasExplicitLocationRequirement) return 100;
  if (remoteCompatible && locationCompatible) return 100;
  if (remoteCompatible || locationCompatible) return 65;
  return 25;
}

export function scoreLanguage(profile: UserScoringProfile, requirements: JobRequirements) {
  if (requirements.languages.length === 0) return 70;
  const languageRequirements = requirements.languages.map(parseLanguageRequirement);
  const profileLanguages = new Set(profile.languageEntries.map((entry) => entry.language));
  const profileText = cleanText([profile.languages.join(" "), profile.baseCVText ?? ""].join(" "));
  const matched = languageRequirements.filter((requirement) => {
    const exactEntry = profile.languageEntries.find((entry) => entry.language === requirement.language);
    if (exactEntry) return languageMeetsRequirement(exactEntry, requirement);
    return profileLanguages.has(requirement.language) || includesPhrase(profileText, requirement.language);
  });
  return overlapScore(matched.length, languageRequirements.length, 55);
}

export function scoreEmployment(profile: UserScoringProfile, requirements: JobRequirements) {
  const preferred = profile.preferredContractType?.toLowerCase();
  if (!preferred || preferred === "both" || requirements.employmentTypes.length === 0) return 75;
  const employmentText = cleanText(requirements.employmentTypes.join(" "));
  if (preferred === "fulltime" && /full.?time|vollzeit/.test(employmentText)) return 100;
  if (preferred === "contract" && /contract|freelance|freiberuflich/.test(employmentText)) return 100;
  return 45;
}

export function scoreSalary(profile: UserScoringProfile, requirements: JobRequirements) {
  const salary = requirements.salary;
  if (!salary?.max && !salary?.min) return 70;
  if (!profile.salaryExpectationMin && !profile.salaryExpectationMax) return 75;
  if (profile.salaryExpectationCurrency && salary.currency && profile.salaryExpectationCurrency !== salary.currency) return 60;

  const jobMax = salary.max ?? salary.min;
  const expectedMin = profile.salaryExpectationMin ?? profile.salaryExpectationMax;
  if (!jobMax || !expectedMin) return 75;
  if (jobMax >= expectedMin) return 100;
  return Math.max(25, Math.round((jobMax / expectedMin) * 100));
}

export function detectHardBlockers(
  profile: UserScoringProfile,
  requirements: JobRequirements,
  scores: Omit<MatchBreakdown, "hardBlockerPenalty">,
  roleResult: ReturnType<typeof scoreRole>,
  gates: HardRequirementGate[] = []
) {
  const blockers: string[] = [];
  const hardText = cleanText(requirements.hardRequirements.join(" "));
  const locationCoveredByGate = gates.some((gate) => gate.kind === "location" && gate.passed);

  blockers.push(...requirements.aiHardBlockers.filter((blocker) => {
    if (!locationCoveredByGate) return true;
    return !/\b(?:onsite|on-site|location|relocation|relocate|based in|office)\b/i.test(blocker);
  }));

  if (roleResult.familyMismatch) {
    blockers.push(`Role mismatch: your profile is focused on ${roleFamilyLabel(roleResult.profileFamily)}, while this job listing is for ${roleFamilyLabel(roleResult.jobFamily)}`);
  }

  if (profile.remotePreference === "remote" && requirements.remotePolicy === "onsite") {
    blockers.push("Role appears onsite-only while your preference is remote");
  }

  if (scores.location !== null && scores.location < 40 && /must|required|muss|erforderlich/.test(hardText)) {
    blockers.push("Mandatory location requirement may not match your profile");
  }

  if (scores.language !== null && scores.language < 50 && requirements.languages.length > 0) {
    blockers.push(`Required language not clearly present: ${requirements.languages.slice(0, 2).join(", ")}`);
  }

  const profileCerts = new Set(profile.certifications.map(canonical));
  const missingCerts = requirements.mustHaveCertifications.filter((cert) => !profileCerts.has(canonical(cert)));
  if (missingCerts.length > 0 && !gates.some((gate) => gate.kind === "certification" && !gate.passed)) {
    blockers.push(`Required certification not found: ${missingCerts.slice(0, 2).join(", ")}`);
  }

  if (requirements.workAuthorization.length > 0 && profile.requiresSponsorship) {
    blockers.push("Work authorization requirement may conflict with sponsorship needs");
  }

  return unique(blockers);
}

export function aggregateScore(breakdown: MatchBreakdown, blockers: string[]) {
  const weighted = (
    (breakdown.skills ?? 60) * 0.35 +
    (breakdown.role ?? 60) * 0.15 +
    (breakdown.seniority ?? 60) * 0.10 +
    (breakdown.experience ?? 60) * 0.15 +
    (breakdown.location ?? 60) * 0.10 +
    (breakdown.language ?? 60) * 0.10 +
    (((breakdown.employment ?? 70) * 0.55) + ((breakdown.salary ?? 70) * 0.45)) * 0.05
  );

  let score = clampScore(weighted);
  if (blockers.length === 1) score = Math.min(score, 55);
  if (blockers.length === 2) score = Math.min(score, 40);
  if (blockers.length >= 3) score = Math.min(score, 25);
  if (blockers.some((blocker) => blocker.startsWith("Role mismatch:"))) {
    score = Math.min(score, 25);
  }
  return score;
}

export function buildExplanation(
  profile: UserScoringProfile,
  requirements: JobRequirements,
  skillResult: ReturnType<typeof scoreSkills>,
  roleMatched: boolean,
  breakdown: MatchBreakdown,
  blockers: string[],
  gates: HardRequirementGate[] = []
) {
  const reasons: string[] = [];
  const gaps: string[] = [];
  const hasRoleMismatch = blockers.some((blocker) => blocker.startsWith("Role mismatch:"));
  const failedLanguageGate = gates.some((gate) => gate.kind === "language" && !gate.passed);
  const failedLocationGate = gates.some((gate) => gate.kind === "location" && !gate.passed);
  const conditionalLocationGate = gates.some((gate) => {
    return gate.kind === "location" && gate.passed && /relocation|onsite availability|being based/i.test(gate.reason);
  });

  if (skillResult.matched.length > 0) {
    reasons.push(`Matches key skills: ${skillResult.matched.slice(0, 4).join(", ")}`);
  }

  if (roleMatched) {
    reasons.push("Role aligns with your target profile");
  }

  if (!hasRoleMismatch && !failedLocationGate && !conditionalLocationGate && (breakdown.location ?? 0) >= 80) {
    reasons.push(requirements.remotePolicy === "remote" ? "Remote policy fits your preferences" : "Location fits your preferences");
  }

  if (requirements.yearsRequired != null && profile.yearsExperience != null && profile.yearsExperience >= requirements.yearsRequired) {
    reasons.push(`Meets ${requirements.yearsRequired}+ years experience requirement`);
  }

  if (!hasRoleMismatch && !failedLanguageGate && (breakdown.language ?? 0) >= 80 && requirements.languages.length > 0) {
    reasons.push(`Language requirements align: ${requirements.languages.slice(0, 2).join(", ")}`);
  }

  if (skillResult.missing.length > 0) {
    gaps.push(`Missing required skills: ${skillResult.missing.slice(0, 4).join(", ")}`);
  }

  if (!roleMatched && requirements.responsibilities.length > 0) {
    gaps.push("Role responsibilities do not strongly match your target roles");
  }

  if ((breakdown.experience ?? 100) < 70 && requirements.yearsRequired != null && profile.yearsExperience != null) {
    gaps.push(`Role asks for ${requirements.yearsRequired}+ years; profile has ${profile.yearsExperience}`);
  }

  if ((breakdown.salary ?? 100) < 70) {
    gaps.push("Salary may be below your saved expectation");
  }

  gaps.push(...hardRequirementGapReasons(gates));
  gaps.push(...blockers);

  return {
    matchReasons: unique(reasons).slice(0, 5),
    gaps: unique(gaps).slice(0, 5),
  };
}
