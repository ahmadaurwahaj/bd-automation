import { prisma } from "@/lib/db";
import type { ExtensionJobInput } from "@/lib/extension/validate-extension-job";

export interface JobScoreResult {
  matchScore: number | null;
  matchReasons: string[];
  gaps: string[];
}

function words(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 2);
}

function includesPhrase(haystack: string, phrase: string) {
  return haystack.toLowerCase().includes(phrase.toLowerCase().trim());
}

function scorePercent(matched: number, total: number) {
  if (total === 0) return 50;
  return Math.round((matched / total) * 100);
}

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function extractExperienceYears(text: string) {
  const matches = [...text.matchAll(/(\d{1,2})\+?\s*(?:years|year|yrs|yr|jahre|jahr)/gi)];
  if (matches.length === 0) return null;
  return Math.max(...matches.map((match) => Number(match[1])).filter(Number.isFinite));
}

export async function scoreJobForUser(userId: string, job: ExtensionJobInput): Promise<JobScoreResult> {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: {
      technicalSkills: true,
      softSkills: true,
      targetRoles: true,
      targetLocations: true,
      remotePreference: true,
      currentRole: true,
      yearsExperience: true,
    },
  });

  if (!profile) {
    return { matchScore: null, matchReasons: [], gaps: [] };
  }

  const jobText = `${job.title} ${job.company} ${job.location ?? ""} ${job.employmentType ?? ""} ${job.description}`.toLowerCase();
  const jobWords = new Set(words(jobText));
  const skills = [...profile.technicalSkills, ...profile.softSkills]
    .map((skill) => skill.trim())
    .filter(Boolean);

  const matchedSkills = skills.filter((skill) => includesPhrase(jobText, skill));
  const skillsScore = scorePercent(matchedSkills.length, Math.min(Math.max(skills.length, 1), 12));

  const targetRoles = profile.targetRoles.map((role) => role.trim()).filter(Boolean);
  const roleMatched = targetRoles.some((role) => includesPhrase(job.title, role) || includesPhrase(job.description, role));
  const currentRoleMatched = profile.currentRole ? includesPhrase(job.title, profile.currentRole) || includesPhrase(job.description, profile.currentRole) : false;
  const roleScore = targetRoles.length === 0 && !profile.currentRole ? 60 : roleMatched || currentRoleMatched ? 100 : 35;

  const targetLocations = profile.targetLocations.map((location) => location.trim().toLowerCase()).filter(Boolean);
  const locationMatched = targetLocations.length === 0 || targetLocations.some((location) => {
    return job.location?.toLowerCase().includes(location) || job.remotePolicy === "remote";
  });
  const remoteMatched = !profile.remotePreference || profile.remotePreference === "flexible" || profile.remotePreference === job.remotePolicy;
  const locationScore = locationMatched && remoteMatched ? 100 : locationMatched || remoteMatched ? 65 : 30;

  const requiredYears = extractExperienceYears(jobText);
  const experienceScore = requiredYears == null || profile.yearsExperience == null
    ? 60
    : profile.yearsExperience >= requiredYears
      ? 100
      : Math.max(20, Math.round((profile.yearsExperience / requiredYears) * 100));

  const matchScore = clampScore(
    skillsScore * 0.45 +
    roleScore * 0.25 +
    locationScore * 0.15 +
    experienceScore * 0.15
  );

  const matchReasons: string[] = [];
  const gaps: string[] = [];

  if (matchedSkills.length > 0) {
    matchReasons.push(`Matches ${matchedSkills.slice(0, 4).join(", ")}`);
  }

  if (roleMatched || currentRoleMatched) {
    matchReasons.push("Role title aligns with your target profile");
  }

  if (locationMatched) {
    matchReasons.push(job.remotePolicy === "remote" ? "Remote role fits your location preferences" : "Location matches your preferences");
  }

  if (requiredYears != null && profile.yearsExperience != null && profile.yearsExperience >= requiredYears) {
    matchReasons.push(`Meets ${requiredYears}+ years experience requirement`);
  }

  const missingSkills = skills
    .filter((skill) => !matchedSkills.includes(skill))
    .filter((skill) => jobWords.has(skill.toLowerCase()));

  if (matchedSkills.length === 0 && skills.length > 0) {
    gaps.push("No clear overlap with saved profile skills");
  }

  if (!roleMatched && !currentRoleMatched && (targetRoles.length > 0 || profile.currentRole)) {
    gaps.push("Role title does not strongly match target roles");
  }

  if (!locationMatched || !remoteMatched) {
    gaps.push("Location or remote policy may not match preferences");
  }

  if (requiredYears != null && profile.yearsExperience != null && profile.yearsExperience < requiredYears) {
    gaps.push(`Role asks for ${requiredYears}+ years; profile has ${profile.yearsExperience}`);
  }

  if (missingSkills.length > 0 && gaps.length < 3) {
    gaps.push(`Review required skills: ${missingSkills.slice(0, 3).join(", ")}`);
  }

  return {
    matchScore,
    matchReasons: matchReasons.slice(0, 5),
    gaps: gaps.slice(0, 5),
  };
}
