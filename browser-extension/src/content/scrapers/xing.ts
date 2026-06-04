import type { ExtractedJob } from "../types";
import { detectRemotePolicy, normalizeEmploymentType, normalizeJob, parseSalary } from "../../shared/normalizeJob";
import { hasJobDetailSignal } from "./generic";
import { meta } from "./dom";

const nonPrimarySectionPattern =
  /similar jobs|ähnliche jobs|weitere jobs|empfohlene jobs|recommended jobs|jobs für dich|people also viewed/i;

function primaryRoot() {
  return document.querySelector<HTMLElement>("main") ?? document.body;
}

function clonePrimaryContent() {
  const clone = primaryRoot().cloneNode(true) as HTMLElement;

  clone.querySelectorAll("h2, h3, [aria-label]").forEach((element) => {
    const label = `${element.textContent ?? ""} ${element.getAttribute("aria-label") ?? ""}`;
    if (!nonPrimarySectionPattern.test(label)) return;

    const container = recommendationContainer(element, clone);
    container?.remove();
  });

  return clone;
}

function recommendationContainer(element: Element, root: HTMLElement) {
  let current = element.parentElement;

  while (current && current !== root) {
    const jobLinks = current.querySelectorAll('a[href*="/jobs/"], a[href*="/stellenangebote/"]').length;
    const textLength = current.textContent?.trim().length ?? 0;

    if (jobLinks > 0 && textLength > 120) return current;
    current = current.parentElement;
  }

  return element.closest("section, article, aside") ?? element.parentElement;
}

function pickFrom(root: ParentNode, selectors: string[]) {
  for (const selector of selectors) {
    const element =
      root instanceof HTMLElement && root.matches(selector)
        ? root
        : root.querySelector<HTMLElement>(selector);
    const value =
      element?.textContent?.trim() ||
      element?.getAttribute("aria-label")?.trim() ||
      element?.getAttribute("title")?.trim();

    if (value) return value;
  }

  return null;
}

function contentText(root: HTMLElement) {
  return root.textContent?.replace(/\s+/g, " ").trim() ?? "";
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

function jsonLdJobs() {
  const jobs: Record<string, unknown>[] = [];

  for (const script of document.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]')) {
    try {
      const parsed = JSON.parse(script.textContent || "{}");
      const items = Array.isArray(parsed) ? parsed : parsed["@graph"] ? parsed["@graph"] : [parsed];
      jobs.push(...items.filter((item: Record<string, unknown>) => {
        const type = item["@type"];
        return type === "JobPosting" || (Array.isArray(type) && type.includes("JobPosting"));
      }));
    } catch {
      // Ignore invalid structured data.
    }
  }

  return jobs;
}

function jsonLdCurrentJob(title: string | null) {
  const pageUrl = new URL(window.location.href);
  const normalizedPath = pageUrl.pathname.replace(/\/$/, "");

  return jsonLdJobs().find((job) => {
    const url = valueToText(job.url ?? job["@id"]);
    if (url) {
      try {
        const jobUrl = new URL(url, window.location.href);
        if (jobUrl.hostname === pageUrl.hostname && jobUrl.pathname.replace(/\/$/, "") === normalizedPath) {
          return true;
        }
      } catch {
        // Fall through to title matching.
      }
    }

    const jobTitle = valueToText(job.title);
    return Boolean(title && jobTitle && jobTitle.trim().toLowerCase() === title.trim().toLowerCase());
  }) ?? null;
}

function companyFromJsonLd(job: Record<string, unknown> | null) {
  const hiringOrganization = job?.hiringOrganization as Record<string, unknown> | undefined;
  return valueToText(hiringOrganization?.name);
}

function locationFromJsonLd(job: Record<string, unknown> | null) {
  return valueToText(job?.jobLocation);
}

function descriptionFromJsonLd(job: Record<string, unknown> | null) {
  return valueToText(job?.description);
}

export function scrapeXing(): ExtractedJob | null {
  if (!hasXingDetailSignal()) return null;

  const root = clonePrimaryContent();
  const pageText = contentText(root);

  const title = pickFrom(root, ["h1", '[data-testid*="job-title" i]', '[class*="job-title" i]']) ?? meta("og:title");
  const jsonLd = jsonLdCurrentJob(title);
  const company = pickFrom(root, [
    '[data-testid*="company" i]',
    '[class*="company" i]',
    'a[href*="/companies/"]',
    'a[href*="/pages/"]',
  ]) ?? companyFromJsonLd(jsonLd);
  const location = pickFrom(root, [
    '[data-testid*="location" i]',
    '[class*="location" i]',
    '[aria-label*="location" i]',
    '[aria-label*="standort" i]',
  ]) ?? locationFromJsonLd(jsonLd);
  const description = pickFrom(root, [
    '[data-testid*="description" i]',
    '[class*="description" i]',
    "article",
    "main",
  ]) ?? descriptionFromJsonLd(jsonLd) ?? meta("description");
  const salaryText = [
    ...root.querySelectorAll<HTMLElement>([
      '[data-testid*="salary" i]',
      '[data-testid*="compensation" i]',
      '[class*="salary" i]',
      '[class*="compensation" i]',
      '[class*="gehalt" i]',
    ].join(",")),
  ].map((element) => element.textContent?.trim()).filter(Boolean).join(" ");
  const salary = parseSalary(salaryText || pageText);

  return normalizeJob({
    title: title ?? undefined,
    company: company ?? undefined,
    location: location ?? undefined,
    description: description ?? undefined,
    remotePolicy: detectRemotePolicy(pageText),
    salaryMin: salary.salaryMin,
    salaryMax: salary.salaryMax,
    salaryCurrency: salary.salaryCurrency,
    salaryPeriod: salary.salaryPeriod,
    employmentType: normalizeEmploymentType(pageText),
    postedAt: valueToText(jsonLd?.datePosted),
    source: window.location.hostname,
    applicationUrl: window.location.href,
    scrapedAt: new Date().toISOString(),
  });
}

function hasXingDetailSignal() {
  return (
    hasJobDetailSignal() ||
    /\/jobs\/.+|\/stellenangebote\/.+/i.test(window.location.pathname)
  );
}
