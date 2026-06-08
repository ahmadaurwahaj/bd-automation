import { z } from "zod";

export const remotePolicySchema = z.enum(["remote", "hybrid", "onsite", "flexible"]).nullable();
export const senioritySchema = z.enum(["junior", "mid", "senior", "lead", "staff", "executive"]).nullable();
export const salaryPeriodSchema = z.enum(["annual", "monthly", "hourly"]).nullable();

const salarySchema = z.object({
  min: z.number().int().positive().nullable(),
  max: z.number().int().positive().nullable(),
  currency: z.string().max(12).nullable(),
  period: salaryPeriodSchema,
});

export const roleFamilySchema = z.enum(["software", "sales", "marketing", "product", "design", "finance", "operations", "other"]).nullable();
export const roleMatchLevelSchema = z.enum(["exact", "related", "transferable", "mismatch", "unknown"]).nullable();

const recommendedBreakdownSchema = z.object({
  skills: z.number().int().min(0).max(100).nullable().default(null),
  role: z.number().int().min(0).max(100).nullable().default(null),
  seniority: z.number().int().min(0).max(100).nullable().default(null),
  experience: z.number().int().min(0).max(100).nullable().default(null),
  location: z.number().int().min(0).max(100).nullable().default(null),
  language: z.number().int().min(0).max(100).nullable().default(null),
  employment: z.number().int().min(0).max(100).nullable().default(null),
  salary: z.number().int().min(0).max(100).nullable().default(null),
}).nullable();

export const jobRequirementsSchema = z.object({
  requiredSkills: z.array(z.string().min(1).max(80)).max(40).default([]),
  preferredSkills: z.array(z.string().min(1).max(80)).max(40).default([]),
  responsibilities: z.array(z.string().min(1).max(220)).max(30).default([]),
  yearsRequired: z.number().int().min(0).max(50).nullable().default(null),
  seniority: senioritySchema.default(null),
  languages: z.array(z.string().min(1).max(60)).max(12).default([]),
  locations: z.array(z.string().min(1).max(120)).max(12).default([]),
  remotePolicy: remotePolicySchema.default(null),
  employmentTypes: z.array(z.string().min(1).max(80)).max(12).default([]),
  salary: salarySchema.nullable().default(null),
  mustHaveCertifications: z.array(z.string().min(1).max(120)).max(20).default([]),
  workAuthorization: z.array(z.string().min(1).max(160)).max(12).default([]),
  hardRequirements: z.array(z.string().min(1).max(220)).max(20).default([]),
  profileRoleFamily: roleFamilySchema.default(null),
  jobRoleFamily: roleFamilySchema.default(null),
  roleMatchLevel: roleMatchLevelSchema.default(null),
  matchedSkills: z.array(z.string().min(1).max(80)).max(40).default([]),
  missingRequiredSkills: z.array(z.string().min(1).max(120)).max(40).default([]),
  transferableSkills: z.array(z.string().min(1).max(120)).max(30).default([]),
  aiHardBlockers: z.array(z.string().min(1).max(220)).max(20).default([]),
  recommendedBreakdown: recommendedBreakdownSchema.default(null),
  scoreRationale: z.string().max(1_500).nullable().default(null),
  confidence: z.number().int().min(0).max(100).nullable().default(null),
  warnings: z.array(z.string().min(1).max(180)).max(10).default([]),
});

export type JobRequirements = z.infer<typeof jobRequirementsSchema>;
export type RoleFamily = Exclude<z.infer<typeof roleFamilySchema>, null | "other">;

export interface MatchBreakdown {
  skills: number | null;
  role: number | null;
  seniority: number | null;
  experience: number | null;
  location: number | null;
  language: number | null;
  employment: number | null;
  salary: number | null;
  hardBlockerPenalty: number;
}

export type HardGateSeverity = "blocker" | "major" | "minor";
export type HardGateKind = "language" | "work_authorization" | "location" | "certification";

export interface HardRequirementGate {
  kind: HardGateKind;
  severity: HardGateSeverity;
  passed: boolean;
  scoreCap: number | null;
  reason: string;
}

export interface JobScoreResult {
  matchScore: number | null;
  matchReasons: string[];
  gaps: string[];
  breakdown: MatchBreakdown | null;
  confidence: number | null;
  requirements: JobRequirements | null;
  hardRequirementGates: HardRequirementGate[];
  warnings: string[];
  version: string;
}

export interface ProfileLanguage {
  language: string;
  level: string | null;
}

export interface UserScoringProfile {
  technicalSkills: string[];
  softSkills: string[];
  targetRoles: string[];
  targetLocations: string[];
  certifications: string[];
  languages: string[];
  languageEntries: ProfileLanguage[];
  remotePreference: string | null;
  preferredContractType: string | null;
  currentRole: string | null;
  yearsExperience: number | null;
  salaryExpectationMin: number | null;
  salaryExpectationMax: number | null;
  salaryExpectationCurrency: string | null;
  workPermit: string | null;
  rightToWork: string | null;
  requiresSponsorship: boolean;
  willingToRelocate: boolean;
  city: string | null;
  country: string | null;
  baseCVText: string | null;
}

export const jobRequirementsJsonShape = {
  requiredSkills: ["string"],
  preferredSkills: ["string"],
  responsibilities: ["string"],
  yearsRequired: "number|null",
  seniority: "junior|mid|senior|lead|staff|executive|null",
  languages: ["string"],
  locations: ["string"],
  remotePolicy: "remote|hybrid|onsite|flexible|null",
  employmentTypes: ["string"],
  salary: { min: "number|null", max: "number|null", currency: "string|null", period: "annual|monthly|hourly|null" },
  mustHaveCertifications: ["string"],
  workAuthorization: ["string"],
  hardRequirements: ["string"],
  profileRoleFamily: "software|sales|marketing|product|design|finance|operations|other|null",
  jobRoleFamily: "software|sales|marketing|product|design|finance|operations|other|null",
  roleMatchLevel: "exact|related|transferable|mismatch|unknown|null",
  matchedSkills: ["string"],
  missingRequiredSkills: ["string"],
  transferableSkills: ["string"],
  aiHardBlockers: ["string"],
  recommendedBreakdown: {
    skills: "number 0-100|null",
    role: "number 0-100|null",
    seniority: "number 0-100|null",
    experience: "number 0-100|null",
    location: "number 0-100|null",
    language: "number 0-100|null",
    employment: "number 0-100|null",
    salary: "number 0-100|null",
  },
  scoreRationale: "string|null",
  confidence: "number 0-100|null",
  warnings: ["string"],
} as const;
