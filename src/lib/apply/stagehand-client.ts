// src/lib/apply/stagehand-client.ts
// Creates an isolated Stagehand v3 instance per automation run.
// Browserbase mode uses Model Gateway through BROWSERBASE_API_KEY.
// Local mode uses a provider key directly. NEVER mutate process.env.

import { Stagehand } from "@browserbasehq/stagehand";
import { decryptKey } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { ApplyError } from "./errors";

export function getStagehandEnv(): "LOCAL" | "BROWSERBASE" {
  return (process.env.STAGEHAND_ENV as "LOCAL" | "BROWSERBASE" | undefined) ?? "BROWSERBASE";
}

export function getStagehandModel(): string {
  return process.env.STAGEHAND_MODEL ?? "google/gemini-3.1-flash-lite";
}

export function validateStagehandEnvironment(): ApplyError | null {
  const env = getStagehandEnv();

  if (env === "BROWSERBASE" && !process.env.BROWSERBASE_API_KEY) {
    return new ApplyError(
      "MISSING_BROWSERBASE_KEY",
      "No Browserbase API key available. Add BROWSERBASE_API_KEY before running auto-apply."
    );
  }

  if (env === "LOCAL" && !process.env.GEMINI_API_KEY) {
    return new ApplyError(
      "MISSING_GEMINI_KEY",
      "No Gemini API key available for local Stagehand mode."
    );
  }

  return null;
}

export async function createStagehandInstance(params: {
  userId: string;
  browserbaseSessionId?: string;
}): Promise<Stagehand> {
  const configError = validateStagehandEnvironment();
  if (configError) throw configError;

  const env = getStagehandEnv();
  const modelName = getStagehandModel();

  if (env === "BROWSERBASE") {
    const stagehand = new Stagehand({
      env,
      apiKey: process.env.BROWSERBASE_API_KEY,
      projectId: process.env.BROWSERBASE_PROJECT_ID,
      browserbaseSessionID: params.browserbaseSessionId,
      model: modelName,
      domSettleTimeout: 3000,
    });

    await stagehand.init();
    return stagehand;
  }

  // Local mode requires a direct provider key. User key takes precedence over fallback.
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: { geminiKeyEnc: true },
  });

  const apiKey = user?.geminiKeyEnc
    ? decryptKey(user.geminiKeyEnc)
    : process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new ApplyError(
      "MISSING_GEMINI_KEY",
      "No Gemini API key available. Add one in Settings → API Keys."
    );
  }

  const stagehand = new Stagehand({
    env,
    browserbaseSessionID: params.browserbaseSessionId,
    model: {
      modelName,
      apiKey,
    },
    domSettleTimeout: 3000,
  });

  await stagehand.init();
  return stagehand;
}
