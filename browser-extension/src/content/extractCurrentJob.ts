import type { ExtractJobMessage, ExtractionResult } from "./types";
import { scrapeGeneric } from "./scrapers/generic";
import { scrapeStepStone } from "./scrapers/stepstone";
import { scrapeXing } from "./scrapers/xing";

function extractCurrentJob(): ExtractionResult {
  try {
    const host = window.location.hostname.toLowerCase();
    const job = host.includes("stepstone")
      ? scrapeStepStone()
      : host.includes("xing")
        ? scrapeXing()
        : scrapeGeneric();

    if (!job) {
      return {
        ok: false,
        reason: "not-job-page",
        message: "Open a job listing to save it",
      };
    }

    return { ok: true, job };
  } catch {
    return {
      ok: false,
      reason: "error",
      message: "Could not read this job page",
    };
  }
}

async function extractCurrentJobWhenReady() {
  const attempts = 7;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const result = extractCurrentJob();
    if (result.ok || result.reason === "unsupported-page") return result;

    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  return extractCurrentJob();
}

chrome.runtime.onMessage.addListener((message: ExtractJobMessage, _sender, sendResponse) => {
  if (message?.type !== "JOBOS_EXTRACT_JOB") return false;
  void extractCurrentJobWhenReady().then(sendResponse);
  return true;
});
