import { prisma } from "@/lib/db";
import type { ExtensionJobInput } from "@/lib/extension/validate-extension-job";
import { getRequirements } from "@/lib/jobs/ai-score-analysis";
import { applyHardRequirementCaps, evaluateHardRequirementGates } from "@/lib/jobs/hard-requirement-gates";
import { skillOnlyRequirements } from "@/lib/jobs/requirement-classification";
import { blendAiScore, parseProfileLanguageEntries, parseProfileLanguages, unique } from "@/lib/jobs/scoring-normalization";
import {
  aggregateScore,
  buildExplanation,
  detectHardBlockers,
  scoreEmployment,
  scoreExperience,
  scoreLanguage,
  scoreLocation,
  scoreRole,
  scoreSalary,
  scoreSeniority,
  scoreSkills,
} from "@/lib/jobs/scoring-rules";
import { recordScoringValidationSample } from "@/lib/jobs/scoring-validation-log";
import type { JobRequirements, JobScoreResult, MatchBreakdown, UserScoringProfile } from "@/lib/jobs/scoring-types";

export type { JobScoreResult } from "@/lib/jobs/scoring-types";

const SCORING_VERSION = "hybrid-v2";

async function buildUserScoringProfile(userId: string): Promise<UserScoringProfile | null> {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: {
      technicalSkills: true,
      softSkills: true,
      targetRoles: true,
      targetLocations: true,
      certifications: true,
      languages: true,
      remotePreference: true,
      preferredContractType: true,
      currentRole: true,
      yearsExperience: true,
      salaryExpectationMin: true,
      salaryExpectationMax: true,
      salaryExpectationCurrency: true,
      workPermit: true,
      rightToWork: true,
      requiresSponsorship: true,
      willingToRelocate: true,
      city: true,
      country: true,
      baseCVText: true,
    },
  });

  if (!profile) return null;

  return {
    ...profile,
    technicalSkills: unique(profile.technicalSkills),
    softSkills: unique(profile.softSkills),
    targetRoles: unique(profile.targetRoles),
    targetLocations: unique(profile.targetLocations),
    certifications: unique(profile.certifications),
    languages: parseProfileLanguages(profile.languages),
    languageEntries: parseProfileLanguageEntries(profile.languages),
  };
}

function profileValidationSnapshot(profile: UserScoringProfile | null) {
  if (!profile) return null;
  return {
    technicalSkills: profile.technicalSkills,
    softSkills: profile.softSkills,
    targetRoles: profile.targetRoles,
    currentRole: profile.currentRole,
    yearsExperience: profile.yearsExperience,
    targetLocations: profile.targetLocations,
    remotePreference: profile.remotePreference,
    preferredContractType: profile.preferredContractType,
    certifications: profile.certifications,
    languages: profile.languages,
    languageEntries: profile.languageEntries,
    salaryExpectationMin: profile.salaryExpectationMin,
    salaryExpectationMax: profile.salaryExpectationMax,
    salaryExpectationCurrency: profile.salaryExpectationCurrency,
    workPermit: profile.workPermit,
    rightToWork: profile.rightToWork,
    requiresSponsorship: profile.requiresSponsorship,
    willingToRelocate: profile.willingToRelocate,
    city: profile.city,
    country: profile.country,
    baseCVExcerpt: profile.baseCVText?.slice(0, 1_500) ?? null,
  };
}

async function recordValidation(userId: string, job: ExtensionJobInput, profile: UserScoringProfile | null, result: JobScoreResult) {
  await recordScoringValidationSample({
    userId,
    job,
    profile: profileValidationSnapshot(profile),
    result,
  });
}

function sanitizeRequirementsForScoring(requirements: JobRequirements): JobRequirements {
  return {
    ...requirements,
    requiredSkills: skillOnlyRequirements(requirements.requiredSkills),
    preferredSkills: skillOnlyRequirements(requirements.preferredSkills),
    matchedSkills: skillOnlyRequirements(requirements.matchedSkills),
    missingRequiredSkills: skillOnlyRequirements(requirements.missingRequiredSkills),
  };
}

export async function scoreJobForUser(userId: string, job: ExtensionJobInput): Promise<JobScoreResult> {
  const profile = await buildUserScoringProfile(userId);
  if (!profile) {
    const result = {
      matchScore: null,
      matchReasons: [],
      gaps: [],
      breakdown: null,
      confidence: null,
      requirements: null,
      hardRequirementGates: [],
      warnings: ["No profile found; scoring skipped."],
      version: SCORING_VERSION,
    };
    await recordValidation(userId, job, profile, result);
    return result;
  }

  const extracted = await getRequirements(userId, job, profile);
  const requirements = sanitizeRequirementsForScoring(extracted.requirements);
  const warnings = extracted.warnings;
  const skillResult = scoreSkills(profile, requirements);
  const roleResult = scoreRole(profile, job, requirements);
  const seniority = scoreSeniority(profile, requirements);
  const experience = scoreExperience(profile, requirements);
  const location = scoreLocation(profile, requirements);
  const language = scoreLanguage(profile, requirements);
  const employment = scoreEmployment(profile, requirements);
  const salary = scoreSalary(profile, requirements);
  const hardRequirementGates = evaluateHardRequirementGates(profile, requirements);

  const initialBreakdown = {
    skills: skillResult.score,
    role: roleResult.score,
    seniority: blendAiScore(seniority, requirements.recommendedBreakdown?.seniority, 0.10),
    experience: blendAiScore(experience, requirements.recommendedBreakdown?.experience, 0.10),
    location,
    language,
    employment,
    salary,
  };
  const blockers = detectHardBlockers(profile, requirements, initialBreakdown, roleResult, hardRequirementGates);
  const breakdown: MatchBreakdown = {
    ...initialBreakdown,
    hardBlockerPenalty: blockers.length,
  };
  const matchScore = applyHardRequirementCaps(aggregateScore(breakdown, blockers), hardRequirementGates);
  const explanation = buildExplanation(profile, requirements, skillResult, roleResult.matched, breakdown, blockers, hardRequirementGates);

  const result = {
    matchScore,
    matchReasons: explanation.matchReasons,
    gaps: explanation.gaps,
    breakdown,
    confidence: requirements.confidence,
    requirements,
    hardRequirementGates,
    warnings,
    version: SCORING_VERSION,
  };
  await recordValidation(userId, job, profile, result);
  return result;
}
