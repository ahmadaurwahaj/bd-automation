import {
  canonical,
  cleanText,
  languageLevelRank,
  parseLanguageRequirement,
  unique,
} from "@/lib/jobs/scoring-normalization";
import type { JobRequirements, ProfileLanguage } from "@/lib/jobs/scoring-types";

const knownLanguages = [
  "german", "deutsch", "english", "englisch", "french", "französisch", "spanish", "spanisch",
  "italian", "portuguese", "dutch", "polish", "turkish", "arabic", "mandarin", "chinese",
];

const certificationAliases = new Map<string, string>([
  ["aws saa", "aws solutions architect"],
  ["aws certified solutions architect", "aws solutions architect"],
  ["aws solutions architect associate", "aws solutions architect"],
  ["csm", "scrum master"],
  ["certified scrum master", "scrum master"],
  ["psm", "scrum master"],
  ["professional scrum master", "scrum master"],
  ["pmp", "project management professional"],
  ["cka", "kubernetes administrator"],
  ["ckad", "kubernetes application developer"],
]);

export function isLanguageRequirement(value: string) {
  const clean = cleanText(value);
  return knownLanguages.some((language) => new RegExp(`\\b${language}\\b`).test(clean)) ||
    /\b(?:a1|a2|b1|b2|c1|c2|native|fluent|business fluent|verhandlungssicher|mother tongue|muttersprache)\b/.test(clean);
}

export function isWorkAuthorizationRequirement(value: string) {
  const clean = cleanText(value);
  return /\b(?:work authorization|right to work|work permit|arbeitserlaubnis|visa|sponsorship|no sponsorship|no visa sponsorship|residence permit|aufenthaltstitel)\b/.test(clean);
}

export function isLocationRequirement(value: string) {
  const clean = cleanText(value);
  return /\b(?:residence in|resident in|wohnort|based in|must be based|onsite|on-site|vor ort|anwesenheit|relocation|commute|commuting|travel to|attend.*meetings|meetings.*office)\b/.test(clean);
}

export function isCertificationRequirement(value: string) {
  const clean = cleanText(value);
  return /\b(?:certification|certified|certificate|zertifikat|aws solutions architect|scrum master|pmp|cka|ckad)\b/.test(clean);
}

export function isNonSkillRequirement(value: string) {
  return isLanguageRequirement(value) ||
    isWorkAuthorizationRequirement(value) ||
    isLocationRequirement(value) ||
    isCertificationRequirement(value);
}

export function skillOnlyRequirements(values: string[]) {
  return unique(values.filter((value) => !isNonSkillRequirement(value)));
}

export function canonicalCertification(value: string) {
  const normalized = canonical(value);
  return certificationAliases.get(normalized) ?? normalized;
}

export function certificationLikeHardRequirements(requirements: JobRequirements) {
  return requirements.hardRequirements.filter(isCertificationRequirement);
}

export function dedupeLanguageRequirements(values: string[]) {
  const byLanguage = new Map<string, ProfileLanguage>();

  for (const value of values.filter(isLanguageRequirement)) {
    const requirement = parseLanguageRequirement(value);
    if (!requirement.language) continue;

    const existing = byLanguage.get(requirement.language);
    const existingRank = languageLevelRank(existing?.level);
    const nextRank = languageLevelRank(requirement.level);

    if (!existing || (nextRank ?? 0) > (existingRank ?? 0)) {
      byLanguage.set(requirement.language, requirement);
    }
  }

  return [...byLanguage.values()];
}
