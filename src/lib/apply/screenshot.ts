// src/lib/apply/screenshot.ts
// Captures full-page screenshot for the review step.
// stagehand.context.pages()[0] is the active page in v3.

import type { Stagehand } from "@browserbasehq/stagehand";

export async function captureReviewScreenshot(
  stagehand: Stagehand
): Promise<string | null> {
  try {
    const page = stagehand.context.pages()[0];
    const buffer: Buffer = await page.screenshot({
      fullPage: true,
      type: "png",
    });
    return buffer.toString("base64");
  } catch (err) {
    console.error("[screenshot] Failed to capture review screenshot:", err);
    return null;
  }
}
