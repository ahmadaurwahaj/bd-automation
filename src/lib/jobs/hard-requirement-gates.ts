import {
  canonicalCertification,
  certificationLikeHardRequirements,
  dedupeLanguageRequirements,
} from "@/lib/jobs/requirement-classification";
import {
  anyLocationMatches,
  cleanText,
  hasMandatoryLocationRequirement,
  languageLevelRank,
  languageMeetsRequirement,
  unique,
} from "@/lib/jobs/scoring-normalization";
import type { HardRequirementGate, JobRequirements, ProfileLanguage, UserScoringProfile } from "@/lib/jobs/scoring-types";

function failedGate(
  kind: HardRequirementGate["kind"],
  severity: HardRequirementGate["severity"],
  scoreCap: number,
  reason: string
): HardRequirementGate {
  return { kind, severity, passed: false, scoreCap, reason };
}

function passedGate(kind: HardRequirementGate["kind"], reason: string): HardRequirementGate {
  return { kind, severity: "minor", passed: true, scoreCap: null, reason };
}

function jobHardText(requirements: JobRequirements) {
  return cleanText([
    ...requirements.hardRequirements,
    ...requirements.workAuthorization,
    ...requirements.locations,
    requirements.remotePolicy ?? "",
  ].join(" "));
}

function languageLabel(requirement: ProfileLanguage) {
  return requirement.level ? `${requirement.language} ${requirement.level}` : requirement.language;
}

function profileLanguageForRequirement(profile: UserScoringProfile, requirement: ProfileLanguage) {
  return profile.languageEntries.find((entry) => entry.language === requirement.language) ?? null;
}

export function evaluateLanguageGate(profile: UserScoringProfile, requirements: JobRequirements): HardRequirementGate[] {
  const languageRequirements = dedupeLanguageRequirements([
    ...requirements.languages,
    ...requirements.hardRequirements.filter((item) => /\b(?:a1|a2|b1|b2|c1|c2)\b/i.test(item)),
  ]);

  const gates: HardRequirementGate[] = [];

  for (const requirement of languageRequirements) {
    const profileLanguage = profileLanguageForRequirement(profile, requirement);
    if (profileLanguage && languageMeetsRequirement(profileLanguage, requirement)) {
      gates.push(passedGate("language", `${languageLabel(requirement)} requirement is present in your profile.`));
      continue;
    }

    if (requirement.level) {
      const profileRank = languageLevelRank(profileLanguage?.level);
      if (profileLanguage && profileRank != null) {
        gates.push(failedGate(
          "language",
          "major",
          72,
          `${languageLabel(requirement)} is required; your saved profile indicates ${profileLanguage.language} ${profileLanguage.level}.`
        ));
      } else if (profileLanguage) {
        gates.push(failedGate(
          "language",
          "major",
          78,
          `${languageLabel(requirement)} is required, but your saved profile does not include a ${profileLanguage.language} level.`
        ));
      } else {
        gates.push(failedGate(
          "language",
          "major",
          72,
          `${languageLabel(requirement)} is required, but it is not present in your saved profile.`
        ));
      }
      continue;
    }

    if (!profileLanguage) {
      gates.push(failedGate(
        "language",
        "major",
        72,
        `${languageLabel(requirement)} is required, but it is not present in your saved profile.`
      ));
    }
  }

  return gates;
}

function mentionsNoSponsorship(requirements: JobRequirements) {
  const text = jobHardText(requirements);
  return /no visa sponsorship|no sponsorship|without sponsorship|keine visa|kein visa|keine arbeitserlaubnis.*nicht|no work permit sponsorship/.test(text);
}

function requiresWorkAuthorization(requirements: JobRequirements) {
  const text = jobHardText(requirements);
  return requirements.workAuthorization.length > 0 ||
    /\b(?:work authorization|right to work|work permit|arbeitserlaubnis|visa|no sponsorship|no visa sponsorship|residence permit|citizenship|citizen|clearance)\b/.test(text);
}

function requiresUsCitizenship(requirements: JobRequirements) {
  const text = jobHardText(requirements);
  return /\b(?:u\.?s\.?|us|united states|american)\s+citizenship\b/.test(text) ||
    /\bcitizenship\b/.test(text) && /\b(?:dod|secret|security|government)\s+(?:clearance|screening)\b/.test(text);
}

function requiresUsWorkAuthorization(requirements: JobRequirements) {
  const text = jobHardText(requirements);
  return /\b(?:u\.?s\.?|us|united states|american)\b/.test(text) &&
    /\b(?:work authorization|right to work|work permit|authorized to work|authorised to work|citizenship|clearance|security screening)\b/.test(text);
}

function hasConfirmedUsCitizenship(profileText: string) {
  return /\b(?:u\.?s\.?|us|united states|american)\s+(?:citizen|citizenship)\b/.test(profileText) ||
    /\b(?:citizen|citizenship)\b/.test(profileText) && /\b(?:u\.?s\.?|us|united states|american)\b/.test(profileText);
}

function hasConfirmedUsWorkAuthorization(profileText: string) {
  return hasConfirmedUsCitizenship(profileText) ||
    /\b(?:u\.?s\.?|us|united states|american)\b/.test(profileText) &&
    /\b(?:work permit|right to work|authorized|authorised|work authorization)\b/.test(profileText);
}

function hasConfirmedWorkAuthorization(profile: UserScoringProfile, requirements: JobRequirements) {
  const profileText = cleanText([
    profile.workPermit ?? "",
    profile.rightToWork ?? "",
  ].join(" "));
  if (!profileText) return false;

  const requirementText = jobHardText(requirements);
  if (requiresUsCitizenship(requirements)) {
    return hasConfirmedUsCitizenship(profileText);
  }
  if (requiresUsWorkAuthorization(requirements)) {
    return hasConfirmedUsWorkAuthorization(profileText);
  }

  if (/\bgermany|deutschland|german\b/.test(requirementText)) {
    return /\bgermany|deutschland|eu|european union|blue card|permanent|citizen|citizenship|work permit|right to work\b/.test(profileText);
  }
  if (/\beu|european union\b/.test(requirementText)) {
    return /\beu|european union|citizen|citizenship|work permit|right to work\b/.test(profileText);
  }
  return /\b(work permit|right to work|citizen|citizenship|permanent|blue card|authorized|authorised)\b/.test(profileText);
}

export function evaluateWorkAuthorizationGate(profile: UserScoringProfile, requirements: JobRequirements): HardRequirementGate[] {
  const gates: HardRequirementGate[] = [];

  if (mentionsNoSponsorship(requirements) && profile.requiresSponsorship) {
    gates.push(failedGate(
      "work_authorization",
      "blocker",
      45,
      "This job does not offer visa sponsorship, but your profile says sponsorship is required."
    ));
  }

  if (!requiresWorkAuthorization(requirements)) return gates;

  if (hasConfirmedWorkAuthorization(profile, requirements)) {
    gates.push(passedGate("work_authorization", "Work authorization requirement is confirmed in your profile."));
    return gates;
  }

  if (requiresUsCitizenship(requirements)) {
    gates.push(failedGate(
      "work_authorization",
      "blocker",
      45,
      "U.S. citizenship is required, but your saved profile does not confirm it."
    ));
    return gates;
  }

  if (requiresUsWorkAuthorization(requirements)) {
    gates.push(failedGate(
      "work_authorization",
      "blocker",
      50,
      "U.S. work authorization is required, but your saved profile does not confirm it."
    ));
    return gates;
  }

  gates.push(failedGate(
    "work_authorization",
    "major",
    78,
    "Work authorization is required, but your saved profile does not confirm it."
  ));
  return gates;
}

function hasCityMatch(profile: UserScoringProfile, requirements: JobRequirements) {
  const profileLocations = unique([
    profile.city ?? "",
    ...profile.targetLocations,
  ]).map(cleanText);
  const jobLocations = requirements.locations.map(cleanText);
  if (profileLocations.length === 0 || jobLocations.length === 0) return false;
  return anyLocationMatches(profileLocations, jobLocations);
}

function hasCountryMatch(profile: UserScoringProfile, requirements: JobRequirements) {
  const country = cleanText(profile.country ?? "");
  if (!country) return false;
  return anyLocationMatches([country], requirements.locations.map(cleanText));
}

function hasMandatoryOnsiteSignal(requirements: JobRequirements) {
  return hasMandatoryLocationRequirement(requirements);
}

function profileLocationLabel(profile: UserScoringProfile) {
  return [profile.city, profile.country].filter(Boolean).join(", ") || "not set";
}

export function evaluateLocationGate(profile: UserScoringProfile, requirements: JobRequirements): HardRequirementGate[] {
  const mandatoryLocation = hasMandatoryOnsiteSignal(requirements);
  if (requirements.remotePolicy === "remote" && !mandatoryLocation) return [];
  if (requirements.locations.length === 0) return [];

  const cityMatch = hasCityMatch(profile, requirements);
  const countryMatch = hasCountryMatch(profile, requirements);
  const primaryLocation = requirements.locations[0];

  if (cityMatch) {
    return [passedGate("location", `Location requirement matches your saved profile: ${primaryLocation}.`)];
  }

  if (mandatoryLocation && countryMatch && requirements.remotePolicy !== "onsite" && requirements.remotePolicy !== "hybrid") {
    return [passedGate("location", `Country residency requirement matches your saved profile: ${primaryLocation}.`)];
  }

  if (requirements.remotePolicy === "onsite") {
    if (profile.willingToRelocate) {
      return [passedGate(
        "location",
        `This onsite role requires relocation to ${primaryLocation}; your profile indicates relocation willingness.`
      )];
    }
    return [failedGate(
      "location",
      "blocker",
      55,
      `This onsite role is in ${primaryLocation}, and your profile does not indicate relocation willingness.`
    )];
  }

  if (requirements.remotePolicy === "hybrid" && mandatoryLocation) {
    if (profile.willingToRelocate) {
      return [passedGate(
        "location",
        `This hybrid role requires onsite availability in ${primaryLocation}; your profile indicates relocation willingness.`
      )];
    }
    return [failedGate(
      "location",
      "major",
      78,
      `This hybrid role requires onsite availability in ${primaryLocation}; your saved location is ${profileLocationLabel(profile)}.`
    )];
  }

  if (mandatoryLocation && !countryMatch) {
    if (profile.willingToRelocate) {
      return [passedGate(
        "location",
        `This role requires being based in ${primaryLocation}; your profile indicates relocation willingness.`
      )];
    }
    return [failedGate(
      "location",
      "blocker",
      45,
      `This role requires being based in ${primaryLocation}; your saved location is ${profileLocationLabel(profile)}.`
    )];
  }

  if (countryMatch) return [];

  return [];
}

export function evaluateCertificationGate(profile: UserScoringProfile, requirements: JobRequirements): HardRequirementGate[] {
  const requiredCertifications = unique([
    ...requirements.mustHaveCertifications,
    ...certificationLikeHardRequirements(requirements),
  ]);
  if (requiredCertifications.length === 0) return [];

  const profileCerts = new Set(profile.certifications.map(canonicalCertification));
  const missing = requiredCertifications.filter((cert) => !profileCerts.has(canonicalCertification(cert)));
  if (missing.length === 0) {
    return [passedGate("certification", "Required certifications are present in your profile.")];
  }

  return [failedGate(
    "certification",
    "blocker",
    60,
    `Required certification not found in your profile: ${missing.slice(0, 2).join(", ")}.`
  )];
}

export function evaluateHardRequirementGates(profile: UserScoringProfile, requirements: JobRequirements) {
  return [
    ...evaluateLanguageGate(profile, requirements),
    ...evaluateWorkAuthorizationGate(profile, requirements),
    ...evaluateLocationGate(profile, requirements),
    ...evaluateCertificationGate(profile, requirements),
  ];
}

export function failedHardRequirementGates(gates: HardRequirementGate[]) {
  return gates.filter((gate) => !gate.passed);
}

export function applyHardRequirementCaps(score: number, gates: HardRequirementGate[]) {
  const caps = failedHardRequirementGates(gates)
    .map((gate) => gate.scoreCap)
    .filter((cap): cap is number => cap !== null);
  if (caps.length === 0) return score;
  return Math.min(score, ...caps);
}

export function hardRequirementGapReasons(gates: HardRequirementGate[]) {
  return failedHardRequirementGates(gates).map((gate) => gate.reason);
}
