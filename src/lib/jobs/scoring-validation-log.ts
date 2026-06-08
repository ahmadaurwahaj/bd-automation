import { mkdir, appendFile } from "node:fs/promises";
import path from "node:path";
import type { ExtensionJobInput } from "@/lib/extension/validate-extension-job";

interface ScoringValidationSample {
  userId: string;
  job: ExtensionJobInput;
  profile: unknown;
  result: unknown;
}

function isValidationLogEnabled() {
  if (process.env.JOB_SCORE_VALIDATION_LOG === "true") return true;
  if (process.env.JOB_SCORE_VALIDATION_LOG === "false") return false;
  return process.env.NODE_ENV !== "production";
}

function validationLogPath() {
  return process.env.JOB_SCORE_VALIDATION_FILE ||
    path.join(process.cwd(), "data", "scoring-validation", "job-score-events.jsonl");
}

export async function recordScoringValidationSample(sample: ScoringValidationSample) {
  if (!isValidationLogEnabled()) return;

  const filePath = validationLogPath();
  const entry = {
    capturedAt: new Date().toISOString(),
    kind: "job-score-validation",
    userId: sample.userId,
    job: sample.job,
    profile: sample.profile,
    result: sample.result,
    review: {
      expectedScore: null,
      expectedLabel: null,
      issue: null,
      notes: "",
    },
  };

  try {
    await mkdir(path.dirname(filePath), { recursive: true });
    await appendFile(filePath, `${JSON.stringify(entry)}\n`, "utf8");
  } catch (error) {
    console.error("[jobs.score.validation] Could not write scoring validation sample", {
      message: error instanceof Error ? error.message : String(error),
    });
  }
}
