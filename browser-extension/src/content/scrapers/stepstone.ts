import type { ExtractedJob } from "../types";
import { normalizeJob, parseSalary } from "../../shared/normalizeJob";
import { hasJobDetailSignal, scrapeGeneric } from "./generic";
import { collectText, pickText } from "./dom";

export function scrapeStepStone(): ExtractedJob | null {
  if (!hasStepStoneDetailSignal()) return null;

  const generic = scrapeGeneric({ forceDetail: true });

  const title = pickText(["h1", '[data-testid="job-title"]', '[data-at="header-job-title"]']);
  const company = pickText(['[data-testid="company-name"]', '[data-at="metadata-company-name"]', '[class*="company" i]']);
  const location = pickText(['[data-testid="job-location"]', '[data-at="metadata-location"]', '[class*="location" i]']);
  const description = pickText(['[data-testid="job-description"]', '[data-at="job-description"]', "main"]);
  const salaryText = collectText([
    '[data-testid*="salary" i]',
    '[data-at*="salary" i]',
    '[class*="salary" i]',
    '[class*="gehalt" i]',
  ]);
  const salary = parseSalary(salaryText || document.body.textContent || "");

  return normalizeJob({
    ...(generic ?? {}),
    title: title ?? generic?.title,
    company: company ?? generic?.company,
    location: location ?? generic?.location,
    description: description ?? generic?.description,
    salaryMin: salary.salaryMin ?? generic?.salaryMin,
    salaryMax: salary.salaryMax ?? generic?.salaryMax,
    salaryCurrency: salary.salaryCurrency ?? generic?.salaryCurrency,
    salaryPeriod: salary.salaryPeriod ?? generic?.salaryPeriod,
    source: window.location.hostname,
    applicationUrl: window.location.href,
  });
}

function hasStepStoneDetailSignal() {
  return (
    hasJobDetailSignal() ||
    /\/stellenangebote--.+\.html/i.test(window.location.pathname)
  );
}
