// lib/stagehand/screening.ts — Extract and answer screening questions
// NOTE: Real implementation requires Stagehand. In dummy mode returns empty.

export async function extractAndAnswerScreeningQuestions(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _page: unknown,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _anthropicKey: string
): Promise<Record<string, string>> {
  // TODO: Use Stagehand to extract visible open-text screening questions,
  // then send them to Claude with the candidate profile and return answers.
  console.log("[stagehand] screening: dummy mode — returning empty answers");
  return {};
}
