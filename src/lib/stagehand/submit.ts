// lib/stagehand/submit.ts — Resume Stagehand session and submit form

export type SubmitResult = {
  success: boolean;
  confirmationRef?: string;
  errorMessage?: string;
};

/**
 * Resumes an existing Stagehand session and clicks the submit button.
 * In dummy mode: returns a fake confirmation ref.
 */
export async function submitApplication(sessionId: string): Promise<SubmitResult> {
  const isDummy = process.env.STAGEHAND_ENABLED !== "true" || sessionId.startsWith("dummy_");

  if (isDummy) {
    console.log(`[stagehand] submitApplication: DUMMY MODE for session ${sessionId}`);
    await new Promise((r) => setTimeout(r, 500));
    return {
      success: true,
      confirmationRef: `DUMMY-${Date.now()}`,
    };
  }

  // ─── REAL IMPLEMENTATION (future) ────────────────────────────────────────
  // TODO:
  // const stagehand = await Stagehand.resume(sessionId);
  // await stagehand.act("Click the submit / send application button");
  // const ref = await stagehand.extract("Extract the application confirmation reference number");
  // await stagehand.close();
  // return { success: true, confirmationRef: ref };

  throw new Error("Real Stagehand submit not yet configured");
}

/**
 * Closes a pending session without submitting.
 */
export async function cancelApplication(sessionId: string): Promise<void> {
  const isDummy = process.env.STAGEHAND_ENABLED !== "true" || sessionId.startsWith("dummy_");
  if (isDummy) {
    console.log(`[stagehand] cancelApplication: DUMMY MODE session ${sessionId}`);
    return;
  }
  // TODO: await Stagehand.resume(sessionId).then(s => s.close());
}
