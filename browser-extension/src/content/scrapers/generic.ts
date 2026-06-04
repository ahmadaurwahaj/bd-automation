import type { ExtractedJob } from "../types";
import { detectRemotePolicy, normalizeEmploymentType, normalizeJob, parseSalary } from "../../shared/normalizeJob";
import { allText, meta, text } from "./dom";

function findJsonLdJobPosting() {
  const scripts = [...document.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]')];
  const jobs: Record<string, unknown>[] = [];

  for (const script of scripts) {
    try {
      const parsed = JSON.parse(script.textContent || "{}");
      const items = Array.isArray(parsed) ? parsed : parsed["@graph"] ? parsed["@graph"] : [parsed];
      const found = items.filter((item: Record<string, unknown>) => {
        const type = item["@type"];
        return type === "JobPosting" || (Array.isArray(type) && type.includes("JobPosting"));
      });

      jobs.push(...found as Record<string, unknown>[]);
    } catch {
      // Ignore invalid structured data.
    }
  }

  return jobs.length > 0 ? { job: jobs[0], count: jobs.length } : null;
}

function valueToText(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(valueToText).filter(Boolean).join(", ");
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return valueToText(record.name ?? record.text ?? record.value);
  }
  return null;
}

function salaryFromJsonLd(job: Record<string, unknown>) {
  const baseSalary = job.baseSalary as Record<string, unknown> | undefined;
  const value = baseSalary?.value as Record<string, unknown> | undefined;
  const min = Number(value?.minValue ?? value?.value);
  const max = Number(value?.maxValue ?? value?.value);

  return {
    salaryMin: Number.isFinite(min) ? min : null,
    salaryMax: Number.isFinite(max) ? max : null,
    salaryCurrency: valueToText(baseSalary?.currency) ?? null,
    salaryPeriod: salaryPeriodFromUnitText(valueToText(baseSalary?.unitText)),
  };
}

function salaryPeriodFromUnitText(value: string | null): ExtractedJob["salaryPeriod"] {
  if (!value) return null;
  if (/month|monat/i.test(value)) return "monthly";
  if (/hour|stunde/i.test(value)) return "hourly";
  if (/year|annual|jahr/i.test(value)) return "annual";
  return null;
}

export function hasJobDetailSignal() {
  const bodyText = document.body.textContent?.toLowerCase() || "";
  const applySignal = /\bapply\b|bewerben|jetzt bewerben|zur bewerbung|application/i.test(bodyText);
  const descriptionSignal = Boolean(
    document.querySelector('[data-testid*="description" i], [class*="description" i], [id*="description" i], article')
  );
  const titleSignal = Boolean(document.querySelector("h1"));
  if (hasSearchResultsSignal()) return false;

  return titleSignal && descriptionSignal && applySignal;
}

export function hasSearchResultsSignal() {
  const visibleJobCards = document.querySelectorAll(
    '[data-testid*="job-card" i], [class*="job-card" i], [class*="joblist" i], [class*="job-list" i]'
  ).length;
  const searchUrlSignal = /\/search\b|jobsuche|stellenangebote|job-search|\/jobs\?/i.test(
    `${window.location.pathname}${window.location.search}`
  );

  return searchUrlSignal && visibleJobCards > 1;
}

interface ScrapeGenericOptions {
  forceDetail?: boolean;
}

export function scrapeGeneric(options: ScrapeGenericOptions = {}): ExtractedJob | null {
  const isDetailPage = options.forceDetail || hasJobDetailSignal();
  const jsonLd = findJsonLdJobPosting();

  if (jsonLd && isDetailPage) {
    const title = valueToText(jsonLd.job.title);
    const hiringOrganization = jsonLd.job.hiringOrganization as Record<string, unknown> | undefined;
    const company = valueToText(hiringOrganization?.name);
    const location = valueToText(jsonLd.job.jobLocation);
    const description = valueToText(jsonLd.job.description);
    const salary = salaryFromJsonLd(jsonLd.job);
    const allText = `${title ?? ""} ${company ?? ""} ${location ?? ""} ${description ?? ""} ${valueToText(jsonLd.job.employmentType) ?? ""}`;

    return normalizeJob({
      title: title ?? undefined,
      company: company ?? undefined,
      location: location ?? undefined,
      remotePolicy: detectRemotePolicy(allText),
      salaryMin: salary.salaryMin,
      salaryMax: salary.salaryMax,
      salaryCurrency: salary.salaryCurrency,
      salaryPeriod: salary.salaryPeriod,
      employmentType: normalizeEmploymentType(valueToText(jsonLd.job.employmentType)),
      postedAt: valueToText(jsonLd.job.datePosted) ?? undefined,
      description: description ?? undefined,
      applicationUrl: window.location.href,
      source: window.location.hostname,
      scrapedAt: new Date().toISOString(),
    });
  }

  if (!isDetailPage) return null;

  const title = meta("og:title") || text("h1") || document.title;
  const company = meta("article:author") || text('[data-testid*="company" i]') || text('[class*="company" i]');
  const explicitDescription =
    text('[data-testid*="description" i]') ||
    text('[class*="description" i]') ||
    text('[id*="description" i]') ||
    text("article");
  const description =
    meta("description") ||
    explicitDescription ||
    null;
  const location = text('[data-testid*="location" i]') || text('[class*="location" i]');
  const pageText = allText("main, article, section");
  const salary = parseSalary(pageText);

  return normalizeJob({
    title,
    company: company ?? undefined,
    location: location ?? undefined,
    remotePolicy: detectRemotePolicy(pageText),
    salaryMin: salary.salaryMin,
    salaryMax: salary.salaryMax,
    salaryCurrency: salary.salaryCurrency,
    salaryPeriod: salary.salaryPeriod,
    employmentType: normalizeEmploymentType(pageText),
    postedAt: null,
    description: description ?? undefined,
    applicationUrl: window.location.href,
    source: window.location.hostname,
    scrapedAt: new Date().toISOString(),
  });
}
