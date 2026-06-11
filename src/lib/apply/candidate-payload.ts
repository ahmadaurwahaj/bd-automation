// src/lib/apply/candidate-payload.ts
// Converts Profile + CV + Job records into a safe fill payload.
// NEVER include raw secrets, portal passwords, or unrelated DB fields.

import type { Profile } from "@/generated/prisma";

export type FieldEntry = {
  label: string;
  value: string;
  status: "filled" | "warning" | "skipped";
};

export type CandidatePayload = {
  // Personal
  fullName: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  nationality: string;
  address: string;
  city: string;
  postalCode: string;
  country: string;

  // Online
  linkedinUrl: string;
  xingUrl: string;
  githubUrl: string;
  portfolioUrl: string;

  // Professional
  currentRole: string;
  yearsExperience: string;
  noticePeriod: string;
  salaryExpectationMin: string;
  salaryExpectationMax: string;
  salaryExpectationCurrency: string;
  availableFrom: string;

  // Work auth
  workPermit: string;
  requiresSponsorship: boolean;

  // Preferences
  willingToRelocate: boolean;
  remotePreference: string;
  preferredContractType: string;
  hasDrivingLicense: boolean;
  drivingLicenseType: string;

  // Motivation
  motivationSummary: string;

  // Diversity (only fill if profile has it; otherwise leave empty and warn)
  genderForForms: string;
  hasDisability: boolean | null; // null = do not fill

  // CV text for screening question context
  cvText: string;
};

export function buildCandidatePayload(
  profile: Partial<Profile>,
  cvText: string
): CandidatePayload {
  return {
    fullName: profile.fullName ?? "",
    firstName: profile.firstName ?? "",
    lastName: profile.lastName ?? "",
    email: profile.email ?? "",
    phone: profile.phone ?? "",
    dateOfBirth: profile.dateOfBirth ?? "",
    nationality: profile.nationality ?? "",
    address: profile.address ?? "",
    city: profile.city ?? "",
    postalCode: profile.postalCode ?? "",
    country: profile.country ?? "Germany",
    linkedinUrl: profile.linkedinUrl ?? "",
    xingUrl: profile.xingUrl ?? "",
    githubUrl: profile.githubUrl ?? "",
    portfolioUrl: profile.portfolioUrl ?? "",
    currentRole: profile.currentRole ?? "",
    yearsExperience: profile.yearsExperience?.toString() ?? "",
    noticePeriod: profile.noticePeriod ?? "Immediately",
    salaryExpectationMin: profile.salaryExpectationMin?.toString() ?? "",
    salaryExpectationMax: profile.salaryExpectationMax?.toString() ?? "",
    salaryExpectationCurrency: profile.salaryExpectationCurrency ?? "EUR",
    availableFrom: profile.availableFrom ?? profile.noticePeriod ?? "Immediately",
    workPermit: profile.workPermit ?? "EU citizen",
    requiresSponsorship: profile.requiresSponsorship ?? false,
    willingToRelocate: profile.willingToRelocate ?? false,
    remotePreference: profile.remotePreference ?? "flexible",
    preferredContractType: profile.preferredContractType ?? "fulltime",
    hasDrivingLicense: profile.hasDrivingLicense ?? false,
    drivingLicenseType: profile.drivingLicenseType ?? "B",
    motivationSummary: profile.motivationSummary ?? "",
    // Diversity: only include if profile has explicit value
    genderForForms: profile.genderForForms ?? "",
    hasDisability: profile.genderForForms !== undefined ? (profile.hasDisability ?? null) : null,
    cvText,
  };
}

export function buildFormFillInstruction(
  payload: CandidatePayload,
  screeningAnswers: Record<string, string> = {}
): string {
  const lines: string[] = [
    "Fill the job application form using the candidate information below.",
    "CRITICAL RULES:",
    "- Do NOT submit the form. Stop before the final submit button.",
    "- Do NOT fabricate degrees, certifications, work authorization, visa status, salary history, diversity answers, or references.",
    "- If a required field has no value below, leave it blank and note it as a warning.",
    "- For diversity/EEO fields, only fill if the candidate has provided an explicit value.",
    "",
    "=== PERSONAL ===",
    `Full Name: ${payload.fullName}`,
    `First Name: ${payload.firstName}`,
    `Last Name: ${payload.lastName}`,
    `Email: ${payload.email}`,
    `Phone: ${payload.phone}`,
    `Date of Birth: ${payload.dateOfBirth}`,
    `Nationality: ${payload.nationality}`,
    `Address: ${payload.address}`,
    `City: ${payload.city}`,
    `Postal Code: ${payload.postalCode}`,
    `Country: ${payload.country}`,
    "",
    "=== ONLINE ===",
    `LinkedIn: ${payload.linkedinUrl}`,
    `Xing: ${payload.xingUrl}`,
    `GitHub: ${payload.githubUrl}`,
    `Portfolio: ${payload.portfolioUrl}`,
    "",
    "=== PROFESSIONAL ===",
    `Current Role: ${payload.currentRole}`,
    `Years of Experience: ${payload.yearsExperience}`,
    `Notice Period: ${payload.noticePeriod}`,
    `Salary Min: ${payload.salaryExpectationMin} ${payload.salaryExpectationCurrency}`,
    `Salary Max: ${payload.salaryExpectationMax} ${payload.salaryExpectationCurrency}`,
    `Available From: ${payload.availableFrom}`,
    "",
    "=== WORK AUTHORIZATION ===",
    `Work Permit: ${payload.workPermit}`,
    `Requires Sponsorship: ${payload.requiresSponsorship ? "Yes" : "No"}`,
    "",
    "=== PREFERENCES ===",
    `Willing to Relocate: ${payload.willingToRelocate ? "Yes" : "No"}`,
    `Remote Preference: ${payload.remotePreference}`,
    `Contract Type: ${payload.preferredContractType}`,
    `Driving License: ${payload.hasDrivingLicense ? `Yes (${payload.drivingLicenseType})` : "No"}`,
    "",
    "=== MOTIVATION ===",
    `Cover Letter / Motivation: ${payload.motivationSummary}`,
    "",
    "=== SCREENING ANSWERS ===",
    ...Object.entries(screeningAnswers).map(([q, a]) => `Q: ${q}\nA: ${a}`),
    "",
    "=== STANDARD FALLBACK ===",
    "How did you hear about this role: Job Board",
  ];

  if (payload.genderForForms) {
    lines.push("", "=== DIVERSITY (fill only if explicitly requested) ===");
    lines.push(`Gender: ${payload.genderForForms}`);
    if (payload.hasDisability !== null) {
      lines.push(`Disability status: ${payload.hasDisability ? "Yes" : "Prefer not to say"}`);
    }
  }

  return lines.join("\n");
}

/** Mask a field value for safe client-side display */
export function maskFieldValue(label: string, value: string): string {
  const lower = label.toLowerCase();
  if (lower.includes("email")) {
    const [user, domain] = value.split("@");
    return user ? `${user[0]}***@${domain ?? ""}` : value;
  }
  if (lower.includes("phone")) return value.replace(/\d(?=\d{4})/g, "*");
  if (lower.includes("password") || lower.includes("token") || lower.includes("key")) return "***";
  return value;
}
