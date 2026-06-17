import type { Page } from "playwright";

export type CookieConsentState = {
  detected: boolean;
  reason?: string;
};

const ACCEPT_COOKIE_SELECTORS = [
  "#onetrust-accept-btn-handler",
  "#accept-recommended-btn-handler",
  "#uc-accept-all-button",
  "#usercentrics-cmp-ui button:has-text('Accept all')",
  "#usercentrics-cmp-ui button:has-text('Accept All')",
  "#usercentrics-cmp-ui button:has-text('Accept all services')",
  "#usercentrics-cmp-ui button:has-text('Alle akzeptieren')",
  "#usercentrics-cmp-ui button:has-text('Alles akzeptieren')",
  "#usercentrics-cmp-ui button:has-text('Alle Dienste akzeptieren')",
  "[data-testid='uc-accept-all-button']",
  "[data-testid*='accept-all' i]",
  "[data-testid*='accept']",
  "[id*='accept']",
  "button:has-text('Accept all')",
  "button:has-text('Accept All')",
  "button:has-text('Accept all services')",
  "button:has-text('Accept')",
  "button:has-text('I accept')",
  "button:has-text('Agree')",
  "button:has-text('Agree and continue')",
  "button:has-text('Consent')",
  "button:has-text('Alle akzeptieren')",
  "button:has-text('Alles akzeptieren')",
  "button:has-text('Alle Dienste akzeptieren')",
  "button:has-text('Akzeptieren')",
  "button:has-text('Zustimmen')",
  "button:has-text('Einverstanden')",
  "button:has-text('Auswahl akzeptieren')",
  "[role='button']:has-text('Accept all')",
  "[role='button']:has-text('Accept')",
  "[role='button']:has-text('Alle akzeptieren')",
  "[role='button']:has-text('Akzeptieren')",
  "[aria-label*='Accept']",
  "[aria-label*='akzeptieren' i]",
];

const COOKIE_DETECT_SCRIPT = `() => {
  const text = (document.body?.innerText || "").replace(/\\s+/g, " ").toLowerCase();
  const isVisible = (element) => {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    return style.visibility !== "hidden" && style.display !== "none" && rect.width > 0 && rect.height > 0;
  };
  const isLikelyBlocking = (element) => {
    if (!isVisible(element)) return false;
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    const zIndex = Number.parseInt(style.zIndex || "0", 10);
    const fixed = style.position === "fixed" || style.position === "sticky";
    const large = rect.width >= window.innerWidth * 0.35 && rect.height >= window.innerHeight * 0.15;
    const dialog = element.getAttribute("role") === "dialog" || element.getAttribute("aria-modal") === "true";
    const knownCmp = element.id === "usercentrics-cmp-ui" || element.id === "onetrust-banner-sdk" || element.id === "onetrust-consent-sdk";
    return knownCmp || dialog || (fixed && large && (Number.isNaN(zIndex) || zIndex >= 10));
  };
  const selectors = [
    "#onetrust-banner-sdk",
    "#onetrust-consent-sdk",
    "#usercentrics-cmp-ui",
    "#usercentrics-root",
    "[id*='cookie' i]",
    "[class*='cookie' i]",
    "[id*='consent' i]",
    "[class*='consent' i]",
    "[aria-label*='cookie' i]",
    "[aria-label*='consent' i]"
  ];

  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element && isLikelyBlocking(element)) {
      return { detected: true, reason: selector };
    }
  }

  const signals = [
    "privacy information",
    "we'd like to ask for your consent",
    "ask for your consent",
    "cookie",
    "cookies",
    "vendor list",
    "edit or decline",
    "accept all",
    "accept all services",
    "privacy settings",
    "datenschutzeinstellungen",
    "einwilligung",
    "zustimmung",
    "alle akzeptieren",
    "alles akzeptieren",
    "privatsphäre"
  ];

  const dialogs = Array.from(document.querySelectorAll("[role='dialog'], [aria-modal='true'], aside, div"));
  for (const element of dialogs) {
    if (!isLikelyBlocking(element)) continue;
    const elementText = (element.innerText || "").replace(/\\s+/g, " ").toLowerCase();
    if (signals.some((signal) => elementText.includes(signal))) {
      return { detected: true, reason: "consent text" };
    }
  }

  return { detected: false };
}`;

const CLICK_ACCEPT_SCRIPT = `() => {
  const acceptPatterns = [
    /accept all/i,
    /accept all services/i,
    /accept$/i,
    /i accept/i,
    /agree/i,
    /agree and continue/i,
    /alle akzeptieren/i,
    /alles akzeptieren/i,
    /alle dienste akzeptieren/i,
    /^akzeptieren$/i,
    /zustimmen/i,
    /einverstanden/i,
    /auswahl akzeptieren/i
  ];
  const rejectPatterns = [
    /reject/i,
    /decline/i,
    /ablehnen/i,
    /manage/i,
    /settings/i,
    /einstellungen/i,
    /privacy policy/i,
    /vendor list/i
  ];
  const queryAllDeep = (root) => {
    const elements = [];
    const visit = (node) => {
      if (!node) return;
      if (node.querySelectorAll) {
        elements.push(...node.querySelectorAll("button, [role='button'], input[type='button'], input[type='submit'], a"));
        for (const element of node.querySelectorAll("*")) {
          if (element.shadowRoot) visit(element.shadowRoot);
        }
      }
    };
    visit(root);
    return elements;
  };
  const candidates = queryAllDeep(document);
  for (const element of candidates) {
    const text = (
      element.innerText ||
      element.value ||
      element.getAttribute("aria-label") ||
      element.getAttribute("title") ||
      ""
    ).replace(/\\s+/g, " ").trim();
    if (!text) continue;
    if (rejectPatterns.some((pattern) => pattern.test(text))) continue;
    if (!acceptPatterns.some((pattern) => pattern.test(text))) continue;
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    if (style.visibility === "hidden" || style.display === "none" || rect.width === 0 || rect.height === 0) continue;
    element.scrollIntoView({ block: "center", inline: "center" });
    element.click();
    return { clicked: true, text };
  }
  return { clicked: false };
}`;

function normalizeCookieState(value: unknown): CookieConsentState {
  if (
    value &&
    typeof value === "object" &&
    "detected" in value &&
    typeof (value as { detected?: unknown }).detected === "boolean"
  ) {
    return value as CookieConsentState;
  }
  return { detected: false };
}

function normalizeClickResult(value: unknown): { clicked: boolean } {
  if (
    value &&
    typeof value === "object" &&
    "clicked" in value &&
    typeof (value as { clicked?: unknown }).clicked === "boolean"
  ) {
    return value as { clicked: boolean };
  }
  return { clicked: false };
}

export async function detectCookieConsent(page: Page): Promise<CookieConsentState> {
  try {
    return normalizeCookieState(await page.evaluate(`(${COOKIE_DETECT_SCRIPT})()`));
  } catch {
    return { detected: false };
  }
}

export async function dismissCookieConsent(page: Page): Promise<boolean> {
  for (const selector of ACCEPT_COOKIE_SELECTORS) {
    const locator = page.locator(selector).first();
    try {
      if (!(await locator.isVisible({ timeout: 400 }))) continue;
      await locator.click({ timeout: 2_000 });
      await page.waitForTimeout(500);
      return true;
    } catch {
      // Try the next known consent selector.
    }
  }

  try {
    const result = normalizeClickResult(await page.evaluate(`(${CLICK_ACCEPT_SCRIPT})()`));
    if (result.clicked) {
      await page.waitForTimeout(800);
      return true;
    }
  } catch {
    // Fall through to false.
  }

  return false;
}

export async function clearCookieConsent(page: Page): Promise<{
  cleared: boolean;
  detected: boolean;
  dismissed: boolean;
  reason?: string;
}> {
  let detectedState = await detectCookieConsent(page);
  let dismissed = false;
  if (!detectedState.detected) {
    const clicked = await dismissCookieConsent(page);
    if (!clicked) return { cleared: true, detected: false, dismissed: false };
    dismissed = true;
    detectedState = await detectCookieConsent(page);
  }

  for (let attempt = 0; attempt < 4 && detectedState.detected; attempt += 1) {
    dismissed = (await dismissCookieConsent(page)) || dismissed;
    await page.waitForTimeout(750);
    detectedState = await detectCookieConsent(page);
  }

  return {
    cleared: !detectedState.detected,
    detected: true,
    dismissed,
    reason: detectedState.reason,
  };
}
