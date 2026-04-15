// lib/stagehand/apply.ts — Main prepareApplication() flow
// NOTE: In dummy-data mode this returns a mock result without launching a browser.

import { detectPortalType } from "./detect";
import { buildMockFieldSummary, type FieldEntry } from "./formBuilder";

export type PrepareResult = {
  screenshot: string | null;       // base64 PNG or null
  fieldSummary: FieldEntry[];
  warnings: string[];
  sessionId: string;
  portalType: string;
};

/**
 * Runs the pre-submission flow:
 * 1. Detect portal type
 * 2. (Real: launch Stagehand, login if needed, fill form)
 * 3. Stop before submit, screenshot, return field summary
 *
 * In dummy mode: returns mock data immediately.
 */
export async function prepareApplication(params: {
  jobId: string;
  applicationUrl: string;
  userId: string;
}): Promise<PrepareResult> {
  const portalType = detectPortalType(params.applicationUrl);

  // ─── DUMMY MODE ──────────────────────────────────────────────────────────
  // When STAGEHAND_ENABLED=true in .env, replace this with real Stagehand logic
  const isDummy = process.env.STAGEHAND_ENABLED !== "true";

  if (isDummy) {
    console.log(`[stagehand] prepareApplication: DUMMY MODE for ${params.applicationUrl}`);
    // Simulate a short delay
    await new Promise((r) => setTimeout(r, 800));

    return {
      screenshot: null, // No real screenshot in dummy mode
      fieldSummary: buildMockFieldSummary(),
      warnings: [
        "Running in dummy mode — no real browser session was launched.",
        "Set STAGEHAND_ENABLED=true and configure Playwright to run live.",
      ],
      sessionId: `dummy_session_${params.jobId}_${Date.now()}`,
      portalType,
    };
  }

  // ─── REAL IMPLEMENTATION (future) ────────────────────────────────────────
  // TODO:
  // const { profile, apiKey } = await loadProfileAndKey(params.userId);
  // const stagehand = new Stagehand({ model: "gemini-flash" });
  // await stagehand.init();
  // const page = stagehand.page;
  // if (portalType === "stepstone" || portalType === "xing") {
  //   const creds = await decryptPortalCredentials(params.userId, portalType);
  //   await handlePortalLogin(portalType, creds, page);
  // }
  // await page.goto(params.applicationUrl);
  // const screeningAnswers = await extractAndAnswerScreeningQuestions(page, apiKey);
  // const instruction = buildFormFillInstruction(profile, screeningAnswers);
  // await stagehand.act(instruction);
  // const screenshot = await page.screenshot({ fullPage: true, type: "png" });
  // const fieldSummary = await stagehand.extract(...);
  // const sessionId = stagehand.sessionId;
  // return { screenshot: screenshot.toString("base64"), fieldSummary, warnings: [], sessionId, portalType };

  throw new Error("Real Stagehand mode not yet configured");
}
