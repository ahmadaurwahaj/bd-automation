import { z } from "zod";

const remotePolicySchema = z.enum(["remote", "hybrid", "onsite", "flexible"]).nullable();
const salaryPeriodSchema = z.enum(["annual", "monthly", "hourly"]).nullable();

const normalizedString = z.string().trim();
const optionalText = z.union([normalizedString.min(1), z.null()]).optional().transform((value) => value ?? null);
const optionalNumber = z.union([z.number().int(), z.null()]).optional().transform((value) => value ?? null);

export const extensionJobSchema = z.object({
  title: normalizedString.min(1).max(300),
  company: normalizedString.min(1).max(300),
  location: optionalText,
  remotePolicy: remotePolicySchema.optional().transform((value) => value ?? null),
  salaryMin: optionalNumber,
  salaryMax: optionalNumber,
  salaryCurrency: optionalText,
  salaryPeriod: salaryPeriodSchema.optional().transform((value) => value ?? null),
  employmentType: optionalText,
  postedAt: optionalText,
  description: normalizedString.min(1).max(100_000),
  applicationUrl: normalizedString.url().max(2048),
  sourceUrl: normalizedString.url().max(2048).optional(),
  source: normalizedString.min(1).max(255),
  scrapedAt: normalizedString.datetime(),
});

export type ExtensionJobInput = z.infer<typeof extensionJobSchema>;

export function normalizeApplicationUrl(value: string) {
  const url = new URL(value);
  url.hash = "";

  for (const key of [...url.searchParams.keys()]) {
    const lower = key.toLowerCase();
    if (
      lower.startsWith("utm_") ||
      lower === "fbclid" ||
      lower === "gclid" ||
      lower === "msclkid"
    ) {
      url.searchParams.delete(key);
    }
  }

  return url.toString();
}

export function parseOptionalDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function validateExtensionJobPayload(body: unknown) {
  const parsed = z.object({ job: extensionJobSchema }).safeParse(body);
  if (!parsed.success) return { ok: false as const, error: parsed.error.flatten() };

  const job = parsed.data.job;
  const applicationUrl = normalizeApplicationUrl(job.applicationUrl);
  const sourceUrl = normalizeApplicationUrl(job.sourceUrl ?? job.applicationUrl);

  return {
    ok: true as const,
    job: {
      ...job,
      applicationUrl,
      sourceUrl,
      source: job.source.toLowerCase(),
    },
  };
}
