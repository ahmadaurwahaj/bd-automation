import { createHash } from "node:crypto";
import { z } from "zod";
import { extensionJobSchema, normalizeApplicationUrl } from "@/lib/extension/validate-extension-job";

const remotePolicySchema = z.enum(["remote", "hybrid", "onsite", "flexible"]).nullable();
const salaryPeriodSchema = z.enum(["annual", "monthly", "hourly"]).nullable();

const metaSchema = z.object({
  name: z.string().max(120),
  content: z.string().max(2_000),
});

const linkSchema = z.object({
  text: z.string().max(180),
  href: z.string().url().max(2048),
  ariaLabel: z.string().max(180).nullable(),
  title: z.string().max(180).nullable(),
});

const buttonSchema = z.object({
  text: z.string().max(180),
  ariaLabel: z.string().max(180).nullable(),
  title: z.string().max(180).nullable(),
  testId: z.string().max(120).nullable(),
});

const panelSchema = z.object({
  label: z.string().max(200),
  text: z.string().max(40_000),
  links: z.array(linkSchema).max(12).optional().default([]),
  buttons: z.array(buttonSchema).max(12).optional().default([]),
  hasHeading: z.boolean(),
  hasApplyButton: z.boolean(),
  jobLinkCount: z.number().int().min(0).max(500),
  score: z.number(),
  source: z.enum(["focused-detail", "candidate"]).optional().default("candidate"),
});

export const pageSnapshotSchema = z.object({
  url: z.string().url().max(2048),
  hostname: z.string().min(1).max(255),
  pageTitle: z.string().max(500),
  jsonLdJobPostings: z.array(z.unknown()).max(8),
  meta: z.array(metaSchema).max(80),
  mainText: z.string().max(80_000),
  candidatePanels: z.array(panelSchema).max(8),
  capturedAt: z.string().datetime(),
});

function normalizeRemotePolicy(value: unknown) {
  if (value == null || value === "") return null;
  const text = String(value).toLowerCase();
  if (/hybrid/.test(text)) return "hybrid";
  if (/remote|homeoffice|home office|work from home/.test(text)) return "remote";
  if (/on[-\s]?site|onsite|vor ort|office/.test(text)) return "onsite";
  if (/flexible|flexibel/.test(text)) return "flexible";
  return null;
}

function normalizeSalaryPeriod(value: unknown) {
  if (value == null || value === "") return null;
  const text = String(value).toLowerCase();
  if (/month|monat|monthly|monatlich|mtl/.test(text)) return "monthly";
  if (/hour|hourly|stunde|stündlich/.test(text)) return "hourly";
  if (/year|annual|annually|jahr|jährlich/.test(text)) return "annual";
  return null;
}

const aiJobSchema = z.object({
  title: z.string().nullable().optional(),
  company: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  remotePolicy: z.preprocess(normalizeRemotePolicy, remotePolicySchema).optional(),
  salaryMin: z.union([z.number(), z.string(), z.null()]).optional(),
  salaryMax: z.union([z.number(), z.string(), z.null()]).optional(),
  salaryCurrency: z.string().nullable().optional(),
  salaryPeriod: z.preprocess(normalizeSalaryPeriod, salaryPeriodSchema).optional(),
  employmentType: z.string().nullable().optional(),
  postedAt: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  applicationUrl: z.string().nullable().optional(),
  confidence: z.preprocess((value) => {
    if (typeof value === "string") return Number(value);
    return value;
  }, z.number().min(0).max(100).nullable()).optional(),
  warnings: z.array(z.string()).optional(),
});

export type PageSnapshotInput = z.infer<typeof pageSnapshotSchema>;

function compact(value: unknown, maxLength = 12_000) {
  return JSON.stringify(value, null, 2).slice(0, maxLength);
}

function parseSalaryNumber(value: number | string | null | undefined) {
  if (value == null) return null;
  if (typeof value === "number") return Number.isFinite(value) ? Math.round(value) : null;

  const withoutCents = value.replace(/([.,])\d{2}$/, "");
  const digits = withoutCents.replace(/[^\d]/g, "");
  if (!digits) return null;

  const parsed = Number(digits);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeCurrency(value: string | null | undefined) {
  if (!value) return null;
  const text = value.trim().toUpperCase();
  const compactText = text.replace(/[\s._-]+/g, "");

  const aliases: Array<[string, RegExp]> = [
    ["EUR", /^(€|EUR|EURO|EUROS)$/],
    ["USD", /^(\$|US\$|USD|DOLLAR|DOLLARS|USDOLLAR|USDOLLARS)$/],
    ["CAD", /^(CA\$|C\$|CAD|CANDOLLAR|CANADIANDOLLAR|CANADIANDOLLARS)$/],
    ["AUD", /^(A\$|AUD|AUSTRALIANDOLLAR|AUSTRALIANDOLLARS)$/],
    ["CHF", /^(CHF|SFR|FR|SWISSFRANC|SWISSFRANCS)$/],
    ["GBP", /^(£|GBP|POUND|POUNDS|STERLING)$/],
    ["NZD", /^(NZ\$|NZD|NEWZEALANDDOLLAR|NEWZEALANDDOLLARS)$/],
    ["SEK", /^(SEK|KR|SWEDISHKRONA|SWEDISHKRONOR)$/],
    ["NOK", /^(NOK|NORWEGIANKRONE|NORWEGIANKRONER)$/],
    ["DKK", /^(DKK|DANISHKRONE|DANISHKRONER)$/],
    ["PLN", /^(PLN|ZL|ZŁ|ZLOTY|ZLOTYS)$/],
    ["INR", /^(₹|INR|RUPEE|RUPEES|INDIANRUPEE|INDIANRUPEES)$/],
    ["JPY", /^(¥|JPY|YEN)$/],
    ["CNY", /^(CN¥|CNY|RMB|YUAN)$/],
    ["SGD", /^(S\$|SGD|SINGAPOREDOLLAR|SINGAPOREDOLLARS)$/],
    ["HKD", /^(HK\$|HKD|HONGKONGDOLLAR|HONGKONGDOLLARS)$/],
  ];

  for (const [currency, pattern] of aliases) {
    if (pattern.test(compactText)) return currency;
  }

  const isoCode = text.match(/\b[A-Z]{3}\b/)?.[0];
  return isoCode ?? text.slice(0, 10);
}

function normalizeDescription(value: string | null | undefined) {
  if (!value) return "";
  return value
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function hashString(value: string) {
  return createHash("sha256").update(value).digest("hex").slice(0, 32);
}

function isLikelyListUrl(value: string) {
  try {
    const url = new URL(value);
    const text = `${url.pathname} ${url.search}`.toLowerCase();
    return /search|jobsuche|stellenangebote|job-search|\/jobs\b|query|keyword|where|page=|q=/.test(text);
  } catch {
    return false;
  }
}

function selectedPanelIdentity(snapshot: PageSnapshotInput) {
  const focusedPanel = snapshot.candidatePanels.find((panel) => panel.source === "focused-detail");
  const bestPanel = focusedPanel ?? snapshot.candidatePanels[0];
  return bestPanel
    ? [
      bestPanel.label,
      bestPanel.links.map((link) => `${link.text} ${link.href}`).join("\n"),
      bestPanel.buttons.map((button) => `${button.text} ${button.ariaLabel ?? ""} ${button.title ?? ""} ${button.testId ?? ""}`).join("\n"),
      bestPanel.text.slice(0, 4_000),
    ].join("\n")
    : snapshot.mainText.slice(0, 4_000);
}

function selectedFallbackApplicationUrl(snapshot: PageSnapshotInput, identity: string) {
  const url = new URL(snapshot.url);
  url.hash = "";
  url.searchParams.set("__jobos_selected", hashString(identity));
  return normalizeApplicationUrl(url.toString());
}

function normalizeExtractedApplicationUrl(
  value: string | null | undefined,
  fallback: string,
  snapshot: PageSnapshotInput,
  identity: string
) {
  const candidate = value?.trim();
  if (!candidate) {
    return isLikelyListUrl(fallback)
      ? selectedFallbackApplicationUrl(snapshot, identity)
      : normalizeApplicationUrl(fallback);
  }

  try {
    const normalizedCandidate = normalizeApplicationUrl(new URL(candidate, fallback).toString());
    const normalizedFallback = normalizeApplicationUrl(fallback);
    if (normalizedCandidate === normalizedFallback && isLikelyListUrl(fallback)) {
      return selectedFallbackApplicationUrl(snapshot, identity);
    }

    return normalizedCandidate;
  } catch {
    return isLikelyListUrl(fallback)
      ? selectedFallbackApplicationUrl(snapshot, identity)
      : normalizeApplicationUrl(fallback);
  }
}

function extractJsonObject(text: string) {
  const withoutFence = text
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();

  try {
    return JSON.parse(withoutFence);
  } catch {
    const start = withoutFence.indexOf("{");
    const end = withoutFence.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) throw new Error("Gemini did not return JSON");
    return JSON.parse(withoutFence.slice(start, end + 1));
  }
}

function promptForSnapshot(snapshot: PageSnapshotInput) {
  const bestPanels = snapshot.candidatePanels
    .slice(0, 5)
    .map((panel, index) => ({
      index,
      label: panel.label,
      score: panel.score,
      source: panel.source,
      hasHeading: panel.hasHeading,
      hasApplyButton: panel.hasApplyButton,
      jobLinkCount: panel.jobLinkCount,
      links: panel.links,
      buttons: panel.buttons,
      text: panel.text,
    }));
  const hasFocusedDetailPanel = bestPanels.some((panel) => panel.source === "focused-detail");

  return [
    "Extract structured data for the current job posting from this sanitized page snapshot.",
    "Return only valid JSON. Do not wrap it in markdown.",
    "",
    "Rules:",
    "- Extract only the current/selected job posting.",
    "- A search-results URL can still contain a valid selected job if a detail panel is open.",
    "- If the page has a left job list and right detail panel, use the right/detail panel and ignore the left list cards.",
    "- Prefer candidatePanels where source is focused-detail, especially panels with apply buttons and description text.",
    "- Use one panel as the source of truth. Do not combine salary, title, company, or location from different panels.",
    "- If salary appears in multiple panels, choose the salary from the same focused-detail panel as the selected job title and description.",
    "- Never use salary from a search-result card when a focused-detail panel is available.",
    "- For applicationUrl, prefer a canonical selected-job/detail/apply link from the same focused-detail panel.",
    "- Use panel links and button labels to identify the current job and its canonical/apply URL.",
    "- If the browser URL is a search/list URL that does not change when selecting jobs, do not use it as applicationUrl when a more specific panel link exists.",
    "- If no selected-job-specific link exists, return null for applicationUrl and the server will use the current page URL.",
    "- Ignore similar jobs, recommended jobs, search result cards, ads, nav, footer, and unrelated numbers.",
    "- Do not reject a page only because the URL path contains search, jobs/search, or query parameters.",
    "- Return null fields only when no selected/current job detail can be found in the snapshot.",
    "- If a field is not explicitly present, return null.",
    "- Do not invent data.",
    "- The description field must be a formatted summary, not raw page text.",
    "- Preserve all meaningful original section headings such as About, Aufgaben, Qualifications, Requirements, Benefits, Responsibilities, How to apply.",
    "- Under each heading, summarize the content without losing important requirements, responsibilities, benefits, salary context, remote policy, or application instructions.",
    "- Use newline-separated headings and bullet points. Do not return one giant paragraph.",
    "- For salary, prefer a header/summary/salary block over salary examples inside benefits or description.",
    "- Salary estimates shown by the job portal are valid salary data if they are clearly attached to the selected job, for example 'CHF 62,000 - CHF 74,500 (XING estimate)'.",
    "- For salaryCurrency, return a 3-letter ISO 4217 code when possible. Examples: EUR, USD, CAD, CHF, GBP, AUD, NZD, SEK, NOK, DKK, PLN, INR, JPY, CNY, SGD.",
    "- Recognize currency symbols and labels including €, $, US$, C$, CA$, A$, CHF, SFr., Fr., £, ₹, ¥, kr, zł.",
    "- Do not use training values, company revenue, percentages, team size, vacation days, or commission examples as salary.",
    "",
    "JSON shape:",
    JSON.stringify({
      title: "string|null",
      company: "string|null",
      location: "string|null",
      remotePolicy: "remote|hybrid|onsite|flexible|null",
      salaryMin: "number|null",
      salaryMax: "number|null",
      salaryCurrency: "ISO 4217 currency code string|null",
      salaryPeriod: "annual|monthly|hourly|null",
      employmentType: "string|null",
      postedAt: "string|null",
      description: "string|null",
      applicationUrl: "selected job URL string|null",
      confidence: "number 0-100",
      warnings: ["string"],
    }),
    "",
    "Page:",
    compact({
      url: snapshot.url,
      hostname: snapshot.hostname,
      pageTitle: snapshot.pageTitle,
      meta: snapshot.meta,
      jsonLdJobPostings: snapshot.jsonLdJobPostings,
      candidatePanels: bestPanels,
      mainText: hasFocusedDetailPanel ? null : snapshot.mainText.slice(0, 50_000),
    }, 80_000),
  ].join("\n");
}

async function callGemini(prompt: string, signal?: AbortSignal) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured");

  const model = (process.env.GEMINI_JOB_EXTRACT_MODEL || "gemini-3.1-flash-lite").replace(/^models\//, "");
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      signal,
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: "application/json",
        },
      }),
    }
  );

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof body?.error?.message === "string" ? body.error.message : "Gemini request failed";
    throw new Error(message);
  }

  const text = body?.candidates?.[0]?.content?.parts
    ?.map((part: { text?: string }) => part.text)
    .filter(Boolean)
    .join("\n");

  if (!text) throw new Error("Gemini returned an empty response");
  return text;
}

export async function extractJobWithGemini(snapshot: PageSnapshotInput, options?: { signal?: AbortSignal }) {
  if (process.env.AI_JOB_EXTRACT_ENABLED === "false") {
    throw new Error("AI job extraction is disabled");
  }

  const prompt = promptForSnapshot(snapshot);
  const raw = await callGemini(prompt, options?.signal);
  const parsed = aiJobSchema.parse(extractJsonObject(raw));

  let salaryMin = parseSalaryNumber(parsed.salaryMin);
  let salaryMax = parseSalaryNumber(parsed.salaryMax);
  if (salaryMin != null && salaryMax != null && salaryMin > salaryMax) {
    [salaryMin, salaryMax] = [salaryMax, salaryMin];
  }

  const identity = [
    parsed.title ?? "",
    parsed.company ?? "",
    parsed.location ?? "",
    selectedPanelIdentity(snapshot),
  ].join("\n");

  const jobInput = {
    title: parsed.title ?? "",
    company: parsed.company ?? "",
    location: parsed.location ?? null,
    remotePolicy: parsed.remotePolicy ?? null,
    salaryMin,
    salaryMax,
    salaryCurrency: normalizeCurrency(parsed.salaryCurrency),
    salaryPeriod: parsed.salaryPeriod ?? null,
    employmentType: parsed.employmentType ?? null,
    postedAt: parsed.postedAt ?? null,
    description: normalizeDescription(parsed.description),
    applicationUrl: normalizeExtractedApplicationUrl(parsed.applicationUrl, snapshot.url, snapshot, identity),
    source: snapshot.hostname.toLowerCase(),
    scrapedAt: new Date().toISOString(),
  };

  const job = extensionJobSchema.safeParse(jobInput);
  if (!job.success) {
    const missing = job.error.issues
      .filter((issue) => issue.code === "too_small")
      .map((issue) => issue.path.join("."))
      .filter(Boolean);
    if (missing.length > 0) {
      throw new Error(`AI could not identify a selected job posting. Missing: ${missing.join(", ")}`);
    }

    throw job.error;
  }

  return {
    job: job.data,
    confidence: parsed.confidence ?? null,
    warnings: parsed.warnings ?? [],
  };
}
