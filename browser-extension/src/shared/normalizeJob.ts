import type { ExtractedJob, RemotePolicy } from "../content/types";

const trackingParams = new Set(["fbclid", "gclid", "msclkid"]);
const currencyPatterns: Array<[string, RegExp]> = [
  ["EUR", /€|\beur\b|\beuro\b/i],
  ["USD", /\$|\busd\b|\bdollar\b/i],
  ["CHF", /\bchf\b|\bsfr\.?\b/i],
  ["GBP", /£|\bgbp\b|\bpound\b/i],
  ["CAD", /\bcad\b/i],
  ["AUD", /\baud\b/i],
  ["SEK", /\bsek\b/i],
  ["NOK", /\bnok\b/i],
  ["DKK", /\bdkk\b/i],
  ["PLN", /\bpln\b/i],
];
const salaryContextPattern =
  /salary|compensation|pay range|base pay|annual pay|gehalt|vergütung|bezahlung|lohn|brutto|jahresgehalt|monatsgehalt|estimated pay|estimate/i;
const currencyContextPattern = new RegExp(
  currencyPatterns.map(([, pattern]) => pattern.source).join("|"),
  "i"
);
const salaryNumberPattern = /(?:\d{1,3}(?:[.,'’\s]\d{3})+|\d{4,7}|\d{2,3}\s*(?:k|K)\b)(?:[.,]\d{2})?/g;
const salaryRangePattern = /\d[\d.,'’\s]*(?:k|K)?\s*(?:-|–|—|to|bis)\s*\d[\d.,'’\s]*(?:k|K)?/i;
const salaryPeriodPattern =
  /(?:\/\s*(?:month|monat|mo\.?|mth)|\b(?:per|pro|jährlich|year|yearly|annual|annually|monat|monate|monatsgehalt|monatlich|monthly|mtl\.?|month|hour|hourly|stunde|stündlich)\b)/i;

function stripHtml(value: string) {
  if (!/<[a-z][\s\S]*>/i.test(value)) return value;

  const doc = new DOMParser().parseFromString(value, "text/html");
  return doc.body.textContent || value;
}

export function cleanText(value: string | null | undefined) {
  if (!value) return null;
  return stripHtml(value).replace(/\s+/g, " ").trim() || null;
}

export function normalizeUrl(value: string) {
  const url = new URL(value);
  url.hash = "";

  for (const key of [...url.searchParams.keys()]) {
    const lower = key.toLowerCase();
    if (lower.startsWith("utm_") || trackingParams.has(lower)) {
      url.searchParams.delete(key);
    }
  }

  return url.toString();
}

export function detectRemotePolicy(text: string): RemotePolicy | null {
  const lower = text.toLowerCase();
  if (/\bremote\b|homeoffice|home office|work from home/.test(lower)) return "remote";
  if (/\bhybrid\b|teilweise remote/.test(lower)) return "hybrid";
  if (/on[-\s]?site|vor ort|onsite/.test(lower)) return "onsite";
  if (/flexible|flexibel/.test(lower)) return "flexible";
  return null;
}

export function parseSalary(text: string) {
  const normalized = cleanText(text);
  if (!normalized) return { salaryMin: null, salaryMax: null, salaryCurrency: null, salaryPeriod: null };

  const snippets = salarySnippets(normalized);
  if (snippets.length === 0) return { salaryMin: null, salaryMax: null, salaryCurrency: null, salaryPeriod: null };

  const salaryText = snippets.join(" ");
  const currency = detectSalaryCurrency(salaryText);
  const period = detectSalaryPeriod(salaryText);
  const numbers = snippets
    .flatMap((snippet) => [...snippet.matchAll(salaryNumberPattern)].map((match) => parseSalaryNumber(match[0])))
    .filter((value): value is number => value !== null && value >= 1000 && value <= 1_000_000);

  if (numbers.length === 0) return { salaryMin: null, salaryMax: null, salaryCurrency: currency, salaryPeriod: period };

  return {
    salaryMin: Math.min(...numbers),
    salaryMax: Math.max(...numbers),
    salaryCurrency: currency,
    salaryPeriod: period,
  };
}

function detectSalaryCurrency(text: string) {
  return currencyPatterns.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
}

function detectSalaryPeriod(text: string): ExtractedJob["salaryPeriod"] {
  if (/(?:\/\s*(?:month|monat|mo\.?|mth)|\b(?:pro|per)?\s*(?:monat|monate|monatsgehalt|monatlich|monthly|mtl\.?|month)\b)/i.test(text)) {
    return "monthly";
  }

  if (/(?:\/\s*(?:hour|hr|h|stunde)|\b(?:hour|hourly|stunde|stündlich)\b)/i.test(text)) {
    return "hourly";
  }

  if (/\b(?:jährlich|year|yearly|annual|annually|jahresgehalt)\b/i.test(text)) {
    return "annual";
  }

  return null;
}

function salarySnippets(text: string) {
  const snippets = new Set<string>();
  const contextPattern = new RegExp(`${salaryContextPattern.source}|${currencyContextPattern.source}`, "gi");

  for (const match of text.matchAll(contextPattern)) {
    const index = match.index ?? 0;
    const start = Math.max(0, index - 90);
    const end = Math.min(text.length, index + 140);
    const snippet = text.slice(start, end);

    const hasSalaryContext = salaryContextPattern.test(snippet);
    const hasCurrencyContext = currencyContextPattern.test(snippet);
    const hasSalaryNumber = salaryNumberPattern.test(snippet);
    const hasSalaryShape = salaryRangePattern.test(snippet) || salaryPeriodPattern.test(snippet);

    if (hasSalaryNumber && (hasSalaryContext || (hasCurrencyContext && hasSalaryShape))) {
      snippets.add(snippet);
    }

    salaryContextPattern.lastIndex = 0;
    currencyContextPattern.lastIndex = 0;
    salaryNumberPattern.lastIndex = 0;
    salaryRangePattern.lastIndex = 0;
    salaryPeriodPattern.lastIndex = 0;
  }

  return [...snippets];
}

function parseSalaryNumber(value: string) {
  const hasK = /\bk\b/i.test(value);
  const withoutDecimalCents = value.replace(/([.,])\d{2}$/, "");
  const digits = withoutDecimalCents.replace(/[^\d]/g, "");
  if (!digits) return null;

  const parsed = Number(digits);
  if (!Number.isFinite(parsed)) return null;

  return hasK && parsed < 1000 ? parsed * 1000 : parsed;
}

export function normalizeEmploymentType(value: string | null) {
  const text = cleanText(value);
  if (!text) return null;

  const lower = text.toLowerCase();
  if (/full[-\s]?time|vollzeit/.test(lower)) return "fulltime";
  if (/part[-\s]?time|teilzeit/.test(lower)) return "parttime";
  if (/contract|freelance|befristet/.test(lower)) return "contract";
  if (/intern|praktikum/.test(lower)) return "internship";
  return text;
}

export function normalizeJob(input: Partial<ExtractedJob>): ExtractedJob | null {
  const title = cleanText(input.title);
  const company = cleanText(input.company);
  const description = cleanText(input.description);

  if (!title || !company || !description) return null;

  const pageText = `${title} ${company} ${input.location ?? ""} ${input.employmentType ?? ""} ${description}`;
  const salary = parseSalary(pageText);

  return {
    title,
    company,
    location: cleanText(input.location),
    remotePolicy: input.remotePolicy ?? detectRemotePolicy(pageText),
    salaryMin: input.salaryMin ?? salary.salaryMin,
    salaryMax: input.salaryMax ?? salary.salaryMax,
    salaryCurrency: input.salaryCurrency ?? salary.salaryCurrency,
    salaryPeriod: input.salaryPeriod ?? salary.salaryPeriod,
    employmentType: normalizeEmploymentType(input.employmentType ?? null),
    postedAt: input.postedAt ?? null,
    description,
    applicationUrl: normalizeUrl(input.applicationUrl ?? window.location.href),
    source: input.source || window.location.hostname,
    scrapedAt: input.scrapedAt || new Date().toISOString(),
  };
}
