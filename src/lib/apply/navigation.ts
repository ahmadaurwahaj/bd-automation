// src/lib/apply/navigation.ts
// Resolves a job detail page URL to the actual application form URL.
// Uses Stagehand v3 semantic API — act/extract/observe take strings.

import { z } from "zod";
import { ApplyError } from "./errors";
import type { Stagehand } from "@browserbasehq/stagehand";

export async function navigateToApplicationForm(
  stagehand: Stagehand
): Promise<string> {
  // 1. Check if current page is already an application form
  const formState = await stagehand.extract(
    "Determine whether the current page already contains a job application form. " +
      "Return hasApplicationForm=true only if visible input fields for applying exist, " +
      "such as resume upload, name/email fields, screening questions, or a submit application button. " +
      "A job description page with only text and an Apply button is NOT a form.",
    z.object({
      hasApplicationForm: z.boolean(),
      confidence: z.number(),
      reason: z.string().optional(),
    })
  );

  const page = stagehand.context.pages()[0];

  if (formState.hasApplicationForm && formState.confidence > 0.6) {
    return page.url();
  }

  // 2. Find the primary apply CTA
  const ctas = await stagehand.observe(
    "Find the primary apply button or link on this job posting page. " +
      "Look for: Apply, Apply now, Apply for this job, Bewerben, Jetzt bewerben, Zur Bewerbung, Easy Apply. " +
      "Ignore: newsletter signup, similar jobs, save job, share, follow company, login navigation. " +
      "Return the single most prominent apply action."
  );

  if (!ctas || ctas.length === 0) {
    throw new ApplyError(
      "FORM_NOT_FOUND",
      "No application form or Apply button found on this page."
    );
  }

  // 3. Snapshot existing page count before clicking
  const pagesBefore = stagehand.context.pages().length;

  // 4. Click the apply CTA
  await stagehand.act(ctas[0]);

  // 5. Poll for a new tab (up to 5s) instead of using an event listener.
  //    Stagehand's Page type doesn't expose Playwright's BrowserContext.on().
  let newPage: ReturnType<typeof stagehand.context.pages>[number] | null = null;
  for (let i = 0; i < 10; i++) {
    await new Promise((r) => setTimeout(r, 500));
    const pagesNow = stagehand.context.pages();
    if (pagesNow.length > pagesBefore) {
      newPage = pagesNow[pagesNow.length - 1];
      break;
    }
  }

  if (newPage) {
    // New tab opened — wait for it to load
    try {
      await newPage.waitForLoadState("domcontentloaded");
    } catch {
      // ignore timeout — page may still be usable
    }
    return newPage.url();
  }

  // Same-tab navigation — wait for the page to settle
  try {
    await page.waitForLoadState("domcontentloaded");
  } catch {
    // ignore timeout
  }

  return page.url();
}
