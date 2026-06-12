import { z } from "zod";
import type { Stagehand } from "@browserbasehq/stagehand";
import type { Portal } from "@/generated/prisma";
import { hostMatchesPattern, normalizeHostname, type PortalCredentials } from "./portal-connections";

export type PortalLoginResult =
  | { status: "SKIPPED_ALREADY_AUTHED" }
  | { status: "LOGGED_IN" }
  | { status: "NEEDS_USER_INPUT"; reason: string }
  | { status: "FAILED"; reason: string };

const loginStateSchema = z.object({
  hasApplicationForm: z.boolean(),
  hasLoginForm: z.boolean(),
  hasChallenge: z.boolean(),
  challengeType: z.string().optional(),
  isLoggedIn: z.boolean().optional(),
  reason: z.string().optional(),
});

const USERNAME_SELECTORS = [
  "input[type='email']",
  "input[name*='email' i]",
  "input[id*='email' i]",
  "input[autocomplete='email']",
  "input[name*='user' i]",
  "input[id*='user' i]",
  "input[autocomplete='username']",
  "input[type='text']",
];

const PASSWORD_SELECTORS = [
  "input[type='password']",
  "input[name*='password' i]",
  "input[id*='password' i]",
  "input[autocomplete='current-password']",
];

async function inspectLoginState(stagehand: Stagehand) {
  return stagehand.extract(
    "Inspect the current page for portal login state. Return hasApplicationForm=true if a job application form is visible. " +
      "Return hasLoginForm=true if username/email and password login fields are visible. " +
      "Return hasChallenge=true for CAPTCHA, OTP, passkey, email verification, suspicious login, or human verification. " +
      "Return isLoggedIn=true if the page clearly shows the user is signed in. Do not extract or return any personal field values.",
    loginStateSchema
  );
}

async function fillFirstVisible(
  stagehand: Stagehand,
  selectors: string[],
  value: string
): Promise<boolean> {
  const page = stagehand.context.pages()[0];
  for (const selector of selectors) {
    const locator = page.locator(selector).first();
    try {
      if ((await locator.count()) === 0) continue;
      if (!(await locator.isVisible())) continue;
      await locator.fill(value);
      return true;
    } catch {
      // Try the next selector.
    }
  }
  return false;
}

async function clickLoginSubmit(stagehand: Stagehand): Promise<void> {
  const page = stagehand.context.pages()[0];
  const selectors = [
    "button[type='submit']",
    "input[type='submit']",
    "button:has-text('Log in')",
    "button:has-text('Login')",
    "button:has-text('Sign in')",
    "button:has-text('Einloggen')",
    "button:has-text('Anmelden')",
    "button:has-text('Weiter')",
  ];

  for (const selector of selectors) {
    const locator = page.locator(selector).first();
    try {
      if ((await locator.count()) === 0) continue;
      if (!(await locator.isVisible())) continue;
      await locator.click();
      return;
    } catch {
      // Try the next selector.
    }
  }

  await stagehand.act(
    "Click the login, sign in, anmelden, or continue button for the visible login form. Do not submit a job application."
  );
}

function loginUrlAllowed(portal: Portal, loginUrl: string): boolean {
  const host = normalizeHostname(loginUrl);
  if (!host) return false;
  return portal.domainPatterns.some((pattern) => hostMatchesPattern(host, pattern));
}

export async function loginToPortalIfNeeded(
  stagehand: Stagehand,
  params: {
    portal: Portal;
    credentials: PortalCredentials | null;
    currentUrl: string;
  }
): Promise<PortalLoginResult> {
  let state = await inspectLoginState(stagehand);
  if (state.hasApplicationForm || state.isLoggedIn) {
    return { status: "SKIPPED_ALREADY_AUTHED" };
  }
  if (state.hasChallenge) {
    return {
      status: "NEEDS_USER_INPUT",
      reason: state.challengeType ?? state.reason ?? "Portal verification is required.",
    };
  }
  if (!params.credentials) {
    return { status: "FAILED", reason: "Portal credentials are required." };
  }

  const page = stagehand.context.pages()[0];
  const loginUrl = params.credentials.loginUrl?.trim();
  if (loginUrl) {
    if (!loginUrlAllowed(params.portal, loginUrl)) {
      return { status: "FAILED", reason: "Saved login URL does not match this portal domain." };
    }
    await page.goto(loginUrl, { waitUntil: "domcontentloaded" });
    state = await inspectLoginState(stagehand);
  }

  if (!state.hasLoginForm) {
    await stagehand.act(
      "Open the login or sign in page for this job portal. Do not submit a job application."
    );
    try {
      await page.waitForLoadState("domcontentloaded", 10_000);
    } catch {
      // Page may still be usable.
    }
    state = await inspectLoginState(stagehand);
  }

  if (state.hasChallenge) {
    return {
      status: "NEEDS_USER_INPUT",
      reason: state.challengeType ?? state.reason ?? "Portal verification is required.",
    };
  }
  if (!state.hasLoginForm) {
    return { status: "FAILED", reason: "Could not find the portal login form." };
  }

  const filledUsername = await fillFirstVisible(
    stagehand,
    USERNAME_SELECTORS,
    params.credentials.username
  );
  const filledPassword = await fillFirstVisible(
    stagehand,
    PASSWORD_SELECTORS,
    params.credentials.password
  );

  if (!filledUsername || !filledPassword) {
    return { status: "FAILED", reason: "Could not fill the portal login form." };
  }

  await clickLoginSubmit(stagehand);
  try {
    await page.waitForLoadState("domcontentloaded", 15_000);
  } catch {
    await page.waitForTimeout(2_000);
  }

  const afterLogin = await inspectLoginState(stagehand);
  if (afterLogin.hasChallenge) {
    return {
      status: "NEEDS_USER_INPUT",
      reason: afterLogin.challengeType ?? afterLogin.reason ?? "Portal verification is required.",
    };
  }
  if (afterLogin.hasLoginForm && !afterLogin.isLoggedIn && !afterLogin.hasApplicationForm) {
    return { status: "FAILED", reason: "Portal login failed. Check the saved credentials." };
  }

  if (page.url() !== params.currentUrl && !afterLogin.hasApplicationForm) {
    await page.goto(params.currentUrl, { waitUntil: "domcontentloaded" });
  }

  return { status: "LOGGED_IN" };
}
