// lib/stagehand/login.ts — Handle portal login (StepStone, Xing)
// NOTE: Real implementation requires Stagehand + Playwright.
// In dummy-data mode this is a no-op.

import type { PortalType } from "./detect";

export type LoginCredentials = {
  email: string;
  password: string;
};

export async function handlePortalLogin(
  portalType: PortalType,
  credentials: LoginCredentials,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _page: unknown
): Promise<void> {
  if (portalType === "stepstone" || portalType === "xing") {
    // TODO: Use Stagehand to navigate to login page and fill credentials
    // const { email, password } = credentials;
    // await page.goto(`https://${portalType}.de/login`);
    // await page.fill('[name="email"]', email);
    // await page.fill('[name="password"]', password);
    // await page.click('[type="submit"]');
    console.log(`[stagehand] login: ${portalType} (dummy mode — no-op)`);
  }
}
