export interface PageSnapshotMeta {
  name: string;
  content: string;
}

export interface PageSnapshotLink {
  text: string;
  href: string;
  ariaLabel: string | null;
  title: string | null;
}

export interface PageSnapshotButton {
  text: string;
  ariaLabel: string | null;
  title: string | null;
  testId: string | null;
}

export interface PageSnapshotPanel {
  label: string;
  text: string;
  links: PageSnapshotLink[];
  buttons: PageSnapshotButton[];
  hasHeading: boolean;
  hasApplyButton: boolean;
  jobLinkCount: number;
  score: number;
  source: "focused-detail" | "candidate";
}

export interface PageSnapshot {
  url: string;
  hostname: string;
  pageTitle: string;
  jsonLdJobPostings: unknown[];
  meta: PageSnapshotMeta[];
  mainText: string;
  candidatePanels: PageSnapshotPanel[];
  capturedAt: string;
}

const blockedSelector = [
  "script",
  "style",
  "noscript",
  "svg",
  "img",
  "picture",
  "video",
  "canvas",
  "iframe",
  "nav",
  "footer",
  '[role="navigation"]',
  '[aria-label*="cookie" i]',
  '[class*="cookie" i]',
  '[id*="cookie" i]',
].join(",");

const nonPrimaryPattern =
  /similar jobs|ähnliche jobs|recommended jobs|empfohlene jobs|weitere jobs|jobs für dich|related jobs|sponsored/i;
const applyPattern = /\bapply\b|bewerben|jetzt bewerben|zur bewerbung|application/i;
const descriptionPattern = /\bdescription\b|job description|responsibilities|requirements|qualifications|skills|about this job|what you.?ll do|aufgaben|qualifikation|anforderungen|beschreibung/i;
const selectedPattern = /selected|active|current|open|details?/i;
const currencyPattern =
  /salary|gehalt|compensation|pay range|€|eur\b|euro\b|chf\b|sfr\.?\b|\bfr\.?\b|usd\b|us\$|\$|cad\b|ca\$|c\$|aud\b|a\$|gbp\b|£|nzd\b|nz\$|sek\b|nok\b|dkk\b|\bkr\b|pln\b|zł|inr\b|₹|jpy\b|cny\b|rmb\b|¥|sgd\b|s\$|hkd\b|hk\$/i;

function cleanText(value: string | null | undefined) {
  return value
    ?.replace(/\r/g, "")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim() ?? "";
}

function readableText(element: HTMLElement) {
  return cleanText(element.innerText || element.textContent);
}

function linkText(element: HTMLAnchorElement) {
  return cleanText(element.innerText || element.textContent || element.getAttribute("aria-label") || element.title);
}

function extractLinks(element: HTMLElement) {
  const links = Array.from(element.querySelectorAll<HTMLAnchorElement>("a[href]"))
    .map((link) => {
      let href: string;
      try {
        href = new URL(link.href, window.location.href).toString();
      } catch {
        return null;
      }

      return {
        text: linkText(link).slice(0, 180),
        href,
        ariaLabel: cleanText(link.getAttribute("aria-label")).slice(0, 180) || null,
        title: cleanText(link.title).slice(0, 180) || null,
      };
    })
    .filter((link): link is PageSnapshotLink => Boolean(link))
    .filter((link) => {
      const value = `${link.href} ${link.text} ${link.ariaLabel ?? ""} ${link.title ?? ""}`;
      return /job|stellen|career|position|apply|bewerb/i.test(value);
    });

  const seen = new Set<string>();
  return links
    .filter((link) => {
      if (seen.has(link.href)) return false;
      seen.add(link.href);
      return true;
    })
    .slice(0, 12);
}

function extractButtons(element: HTMLElement) {
  return Array.from(element.querySelectorAll<HTMLButtonElement>("button"))
    .map((button) => ({
      text: cleanText(button.innerText || button.textContent).slice(0, 180),
      ariaLabel: cleanText(button.getAttribute("aria-label")).slice(0, 180) || null,
      title: cleanText(button.title).slice(0, 180) || null,
      testId: cleanText(button.getAttribute("data-testid") || button.getAttribute("data-test")).slice(0, 120) || null,
    }))
    .filter((button) => `${button.text} ${button.ariaLabel ?? ""} ${button.title ?? ""} ${button.testId ?? ""}`.trim())
    .slice(0, 12);
}

function cloneCleanRoot(root: HTMLElement) {
  const clone = root.cloneNode(true) as HTMLElement;

  clone.querySelectorAll(blockedSelector).forEach((element) => element.remove());
  clone.querySelectorAll("h2, h3, [aria-label]").forEach((element) => {
    const label = `${element.textContent ?? ""} ${element.getAttribute("aria-label") ?? ""}`;
    if (!nonPrimaryPattern.test(label)) return;
    const container = element.closest("section, article, aside, li") ?? element.parentElement;
    container?.remove();
  });

  return clone;
}

function extractJsonLdJobPostings() {
  const jobs: unknown[] = [];

  for (const script of Array.from(document.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]'))) {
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

  return jobs.slice(0, 8);
}

function extractMeta() {
  return Array.from(document.querySelectorAll<HTMLMetaElement>("meta[name], meta[property]"))
    .map((element) => ({
      name: element.getAttribute("name") || element.getAttribute("property") || "",
      content: cleanText(element.content),
    }))
    .filter((item) => item.name && item.content)
    .slice(0, 80);
}

function scorePanel(element: HTMLElement, source: PageSnapshotPanel["source"] = "candidate") {
  const text = readableText(element);
  const hasHeading = Boolean(element.querySelector("h1, h2, h3"));
  const hasApplyButton = applyPattern.test(text);
  const jobLinkCount = element.querySelectorAll('a[href*="/jobs/"], a[href*="/stellenangebote/"], a[href*="job"]').length;
  const hasSalary = currencyPattern.test(text);
  const hasLocation = /remote|hybrid|location|standort|onsite|vor ort/i.test(text);
  const hasDescription = descriptionPattern.test(text);
  const selectedMarker = selectedPattern.test(
    [
      element.getAttribute("aria-label"),
      element.getAttribute("aria-selected"),
      element.getAttribute("class"),
      element.getAttribute("data-testid"),
      element.getAttribute("data-test"),
    ].filter(Boolean).join(" ")
  );
  const textLength = text.length;
  const rect = element.getBoundingClientRect();
  const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
  const visibleArea = Math.max(0, Math.min(rect.right, viewportWidth) - Math.max(rect.left, 0)) *
    Math.max(0, Math.min(rect.bottom, window.innerHeight || document.documentElement.clientHeight) - Math.max(rect.top, 0));
  const isRightSidePanel = rect.width >= 320 && rect.left > viewportWidth * 0.28;

  let score = 0;
  if (source === "focused-detail") score += 25;
  if (hasHeading) score += 20;
  if (hasApplyButton) score += 25;
  if (textLength > 450) score += 25;
  if (textLength > 1200) score += 10;
  if (hasDescription) score += 18;
  if (hasSalary) score += 8;
  if (hasLocation) score += 7;
  if (selectedMarker) score += 12;
  if (isRightSidePanel) score += 15;
  if (visibleArea > 80_000) score += 8;
  if (jobLinkCount > 3) score -= 20;
  if (source === "focused-detail" && jobLinkCount > 8) score -= 30;
  if (nonPrimaryPattern.test(text.slice(0, 300))) score -= 30;

  return { score, hasHeading, hasApplyButton, jobLinkCount, source };
}

function panelLabel(element: HTMLElement, fallback: string) {
  return element.getAttribute("aria-label") ||
    element.getAttribute("data-testid") ||
    element.getAttribute("data-test") ||
    element.id ||
    element.tagName.toLowerCase() ||
    fallback;
}

function toSnapshotPanel(element: HTMLElement, index: number, source: PageSnapshotPanel["source"]) {
  const text = readableText(element);
  const scored = scorePanel(element, source);
  return {
    label: panelLabel(element, `panel-${index}`),
    text: text.slice(0, 40_000),
    links: extractLinks(element),
    buttons: extractButtons(element),
    ...scored,
  };
}

function focusedDetailPanels() {
  const selectors = [
    "article",
    '[aria-live]',
    '[aria-current]',
    '[aria-selected="true"]',
    '[data-testid*="detail" i]',
    '[data-testid*="description" i]',
    '[data-testid*="job-view" i]',
    '[data-test*="detail" i]',
    '[data-test*="description" i]',
    '[class*="detail" i]',
    '[class*="description" i]',
    '[class*="job-view" i]',
    '[class*="selected" i]',
    '[class*="active" i]',
  ].join(",");

  const viewportWidth = window.innerWidth || document.documentElement.clientWidth;

  return Array.from(new Set(Array.from(document.body.querySelectorAll<HTMLElement>(selectors))))
    .filter((element) => {
      const rect = element.getBoundingClientRect();
      if (rect.width < 280 || rect.height < 160) return false;
      if (rect.bottom <= 0 || rect.right <= 0) return false;
      if (rect.top >= (window.innerHeight || document.documentElement.clientHeight)) return false;

      const text = readableText(element);
      if (text.length < 180) return false;
      if (nonPrimaryPattern.test(text.slice(0, 300))) return false;

      const looksLikeDetail = applyPattern.test(text) ||
        descriptionPattern.test(text) ||
        Boolean(element.querySelector("h1")) ||
        rect.left > viewportWidth * 0.28;

      return looksLikeDetail;
    })
    .map((element, index) => toSnapshotPanel(element, index, "focused-detail"))
    .filter((panel) => panel.score >= 35);
}

function candidatePanels(root: HTMLElement) {
  const selectors = [
    "main",
    "article",
    "section",
    '[role="main"]',
    '[data-testid*="detail" i]',
    '[class*="detail" i]',
    '[class*="description" i]',
    "main > *",
    "main > * > *",
  ].join(",");

  const panels = [
    ...focusedDetailPanels(),
    ...Array.from(new Set(Array.from(root.querySelectorAll<HTMLElement>(selectors))))
      .map((element, index) => toSnapshotPanel(element, index, "candidate")),
  ];

  const seen = new Set<string>();

  return panels
    .filter((panel) => panel.text.length >= 180 && panel.score >= 20)
    .filter((panel) => {
      const key = panel.text.slice(0, 500);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
}

export function buildPageSnapshot(): PageSnapshot {
  const root = cloneCleanRoot(document.querySelector<HTMLElement>("main") ?? document.body);
  const mainText = readableText(root).slice(0, 80_000);

  return {
    url: window.location.href,
    hostname: window.location.hostname,
    pageTitle: document.title,
    jsonLdJobPostings: extractJsonLdJobPostings(),
    meta: extractMeta(),
    mainText,
    candidatePanels: candidatePanels(root),
    capturedAt: new Date().toISOString(),
  };
}
