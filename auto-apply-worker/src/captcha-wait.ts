import type { Page } from "playwright";

export type CaptchaState = {
  detected: boolean;
  type?: string;
  reason?: string;
};

const CAPTCHA_DETECT_SCRIPT = `() => {
  const text = (document.body?.innerText || "").replace(/\\s+/g, " ").toLowerCase();
  const selectors = [
    ".h-captcha",
    ".g-recaptcha",
    ".cf-turnstile",
    ".cf-challenge",
    ".cf-browser-verification",
    "#cf-wrapper",
    "#cf-challenge-running",
    "#cf-challenge-stage",
    "#challenge-stage",
    "#challenge-running",
    "[data-cf-beacon]",
    "#turnstile-wrapper",
    "#captcha",
    "[data-hcaptcha-sitekey]",
    "[data-sitekey]",
    "[data-turnstile-sitekey]",
    "iframe[src*='hcaptcha.com']",
    "iframe[src*='recaptcha']",
    "iframe[src*='challenges.cloudflare.com']",
    "iframe[title*='Cloudflare' i]",
    "iframe[title*='Turnstile' i]",
    "input[name='cf-turnstile-response']",
    "input[name='g-recaptcha-response']",
    "input[name='h-captcha-response']",
    "iframe[src*='arkoselabs']",
    "iframe[src*='funcaptcha']"
  ];

  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element) {
      return { detected: true, type: "widget", reason: selector };
    }
  }

  const textSignals = [
    "captcha",
    "verify you are human",
    "verify that you are human",
    "checking your browser",
    "checking your browser before accessing",
    "checking if the site connection is secure",
    "checking if the connection is secure",
    "just a moment",
    "please wait while we verify",
    "review the security of your connection",
    "verify you are not a robot",
    "complete the security check",
    "ray id",
    "cloudflare",
    "turnstile",
    "security check",
    "human verification",
    "are you a human",
    "ich bin ein mensch",
    "bestätigen sie, dass sie ein mensch sind",
    "sicherheitsprüfung"
  ];

  const hasChallengeText = textSignals.some((signal) => text.includes(signal));
  if (hasChallengeText) {
    return { detected: true, type: "text", reason: "challenge text" };
  }

  return { detected: false };
}`;

function normalizeCaptchaState(value: unknown): CaptchaState {
  if (
    value &&
    typeof value === "object" &&
    "detected" in value &&
    typeof (value as { detected?: unknown }).detected === "boolean"
  ) {
    return value as CaptchaState;
  }
  return { detected: false };
}

export async function detectCaptcha(page: Page): Promise<CaptchaState> {
  try {
    return normalizeCaptchaState(await page.evaluate(`(${CAPTCHA_DETECT_SCRIPT})()`));
  } catch {
    return { detected: false };
  }
}

export async function waitForCaptchaToClear(params: {
  page: Page;
  timeoutMs?: number;
  pollMs?: number;
  onDetected?: (state: CaptchaState) => Promise<void> | void;
}): Promise<{ cleared: boolean; detected: boolean; reason?: string }> {
  const { page, timeoutMs = 10 * 60_000, pollMs = 3_000, onDetected } = params;
  const firstState = await detectCaptcha(page);
  if (!firstState.detected) return { cleared: true, detected: false };
  await onDetected?.(firstState);

  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    await page.waitForTimeout(pollMs);
    const state = await detectCaptcha(page);
    if (!state.detected) {
      await page.waitForTimeout(1_000);
      return { cleared: true, detected: true, reason: firstState.reason };
    }
  }

  return { cleared: false, detected: true, reason: firstState.reason };
}
