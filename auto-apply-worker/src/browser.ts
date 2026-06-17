import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import type { WorkerSettings } from "./types.js";

type StoredBrowserSession = {
  browser: Browser;
  context: BrowserContext;
  page: Page;
  expiresAt: number;
  timeout: NodeJS.Timeout;
};

const sessions = new Map<string, StoredBrowserSession>();

function forgetBrowserSession(automationSessionId: string): void {
  const session = sessions.get(automationSessionId);
  if (!session) return;
  clearTimeout(session.timeout);
  sessions.delete(automationSessionId);
}

export async function createBrowserSession(
  automationSessionId: string,
  settings: WorkerSettings
): Promise<StoredBrowserSession> {
  await closeBrowserSession(automationSessionId);
  const browser = await chromium.launch({ headless: settings.headless });
  const context = await browser.newContext({
    viewport: { width: 1366, height: 900 },
    acceptDownloads: true,
  });
  const page = await context.newPage();
  const expiresAt = Date.now() + settings.reviewTtlMinutes * 60_000;
  const timeout = setTimeout(() => {
    void closeBrowserSession(automationSessionId);
  }, settings.reviewTtlMinutes * 60_000);

  const session = { browser, context, page, expiresAt, timeout };
  sessions.set(automationSessionId, session);

  browser.on("disconnected", () => {
    forgetBrowserSession(automationSessionId);
  });
  context.on("close", () => {
    forgetBrowserSession(automationSessionId);
  });
  page.on("close", () => {
    forgetBrowserSession(automationSessionId);
  });

  return session;
}

export function getBrowserSession(automationSessionId: string): StoredBrowserSession | null {
  const session = sessions.get(automationSessionId);
  if (!session) return null;
  if (
    session.expiresAt < Date.now() ||
    session.page.isClosed() ||
    !session.browser.isConnected()
  ) {
    void closeBrowserSession(automationSessionId);
    return null;
  }
  return session;
}

export async function closeBrowserSession(automationSessionId: string): Promise<void> {
  const session = sessions.get(automationSessionId);
  if (!session) return;
  forgetBrowserSession(automationSessionId);
  await session.browser.close().catch(() => null);
}

export async function closeAllBrowserSessions(): Promise<void> {
  await Promise.all([...sessions.keys()].map((id) => closeBrowserSession(id)));
}
