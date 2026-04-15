// lib/stagehand/formBuilder.ts — Build the form fill instruction for Stagehand

import type { Profile } from "@/generated/prisma";

export type FieldEntry = {
  label: string;
  value: string;
  status: "filled" | "warning" | "skipped";
};

export function buildFormFillInstruction(profile: Partial<Profile>, screeningAnswers: Record<string, string> = {}): string {
  const lines: string[] = [
    "Fill the job application form using the following candidate information.",
    "Do NOT submit the form. Stop before the final submit button.",
    "After filling, return a JSON summary of every field you touched.",
    "",
    "=== PERSONAL INFORMATION ===",
    `Full Name: ${profile.fullName ?? ""}`,
    `First Name: ${profile.firstName ?? ""}`,
    `Last Name: ${profile.lastName ?? ""}`,
    `Email: ${profile.email ?? ""}`,
    `Phone: ${profile.phone ?? ""}`,
    `Date of Birth: ${profile.dateOfBirth ?? ""}`,
    `Nationality: ${profile.nationality ?? ""}`,
    `Address: ${profile.address ?? ""}`,
    `City: ${profile.city ?? ""}`,
    `Postal Code: ${profile.postalCode ?? ""}`,
    `Country: ${profile.country ?? "Germany"}`,
    "",
    "=== ONLINE PRESENCE ===",
    `LinkedIn: ${profile.linkedinUrl ?? ""}`,
    `Xing: ${profile.xingUrl ?? ""}`,
    `GitHub: ${profile.githubUrl ?? ""}`,
    `Portfolio: ${profile.portfolioUrl ?? ""}`,
    "",
    "=== PROFESSIONAL ===",
    `Current Role: ${profile.currentRole ?? ""}`,
    `Current Company: ${profile.currentCompany ?? ""}`,
    `Years of Experience: ${profile.yearsExperience ?? ""}`,
    `Notice Period: ${profile.noticePeriod ?? ""}`,
    `Salary Expectation Min: ${profile.salaryExpectationMin ?? ""}`,
    `Salary Expectation Max: ${profile.salaryExpectationMax ?? ""}`,
    `Currency: ${profile.salaryExpectationCurrency ?? "EUR"}`,
    `Available From: ${profile.availableFrom ?? ""}`,
    "",
    "=== WORK AUTHORIZATION ===",
    `Work Permit: ${profile.workPermit ?? "EU citizen"}`,
    `Requires Sponsorship: ${profile.requiresSponsorship ? "Yes" : "No"}`,
    "",
    "=== PREFERENCES ===",
    `Willing to Relocate: ${profile.willingToRelocate ? "Yes" : "No"}`,
    `Remote Preference: ${profile.remotePreference ?? "flexible"}`,
    `Contract Type: ${profile.preferredContractType ?? "fulltime"}`,
    `Driving License: ${profile.hasDrivingLicense ? `Yes (${profile.drivingLicenseType ?? "B"})` : "No"}`,
    "",
    "=== OPEN TEXT / MOTIVATION ===",
    `Motivation/Cover Letter: ${profile.motivationSummary ?? ""}`,
    "",
    "=== SCREENING QUESTION ANSWERS ===",
    ...Object.entries(screeningAnswers).map(([q, a]) => `Q: ${q}\nA: ${a}`),
    "",
    "=== STANDARD FALLBACKS ===",
    "How did you hear about this role: Job Board",
    "",
    "=== DIVERSITY (only fill if explicitly required) ===",
    `Gender: ${profile.genderForForms ?? "Prefer not to say"}`,
    `Disability: ${profile.hasDisability ? "Yes" : "Prefer not to say"}`,
    "",
    "IMPORTANT: Stop before submit. Take a full-page screenshot. Return JSON with filled fields.",
  ];

  return lines.join("\n");
}

export function buildMockFieldSummary(): FieldEntry[] {
  return [
    { label: "Full Name", value: "John Doe", status: "filled" },
    { label: "Email", value: "john.doe@example.com", status: "filled" },
    { label: "Phone", value: "+49 123 4567890", status: "filled" },
    { label: "LinkedIn URL", value: "https://linkedin.com/in/johndoe", status: "filled" },
    { label: "CV / Resume", value: "tailored_cv.docx", status: "filled" },
    { label: "Years of Experience", value: "8", status: "filled" },
    { label: "Salary Expectation", value: "80,000 – 95,000 EUR", status: "filled" },
    { label: "Notice Period", value: "3 months", status: "filled" },
    { label: "Motivation / Cover Letter", value: "(motivation text filled)", status: "filled" },
    { label: "Driving License", value: "N/A (not required)", status: "skipped" },
    { label: "Diversity fields", value: "N/A (not visible on this form)", status: "skipped" },
  ];
}
