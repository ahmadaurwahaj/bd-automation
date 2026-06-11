import type { Stagehand } from "@browserbasehq/stagehand";

type StoredSession = {
  stagehand: Stagehand;
  timeout: ReturnType<typeof setTimeout>;
};

const LOCAL_SESSION_TTL_MS = 10 * 60 * 1000;
const sessions = new Map<string, StoredSession>();

export function isLocalStagehandEnv(): boolean {
  return process.env.STAGEHAND_ENV === "LOCAL";
}

export function storeLocalStagehandSession(
  automationSessionId: string,
  stagehand: Stagehand
): void {
  closeLocalStagehandSession(automationSessionId).catch((err) => {
    console.error("[local-session-store] Failed to replace local session:", err);
  });

  const timeout = setTimeout(() => {
    closeLocalStagehandSession(automationSessionId).catch((err) => {
      console.error("[local-session-store] Failed to expire local session:", err);
    });
  }, LOCAL_SESSION_TTL_MS);

  sessions.set(automationSessionId, { stagehand, timeout });
}

export function takeLocalStagehandSession(
  automationSessionId: string
): Stagehand | null {
  const stored = sessions.get(automationSessionId);
  if (!stored) return null;

  clearTimeout(stored.timeout);
  sessions.delete(automationSessionId);
  return stored.stagehand;
}

export async function closeLocalStagehandSession(
  automationSessionId: string
): Promise<void> {
  const stored = sessions.get(automationSessionId);
  if (!stored) return;

  clearTimeout(stored.timeout);
  sessions.delete(automationSessionId);
  await stored.stagehand.close();
}
