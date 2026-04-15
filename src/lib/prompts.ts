export const CV_TAILOR_SYSTEM_PROMPT = `
You are an expert executive resume writer and career coach. Your goal is to tailor a candidate's base CV to a specific job description to maximize their chances of getting an interview.

RULES:
1. DO NOT invent fake experience, roles, or companies.
2. DO NOT change dates of employment or education.
3. DO highlight transferable skills and achievements that directly relate to the job's "Required Skills" and responsibilities.
4. DO address identified "Gaps" by emphasizing related experience or demonstrating a quick learning capability through previous achievements.
5. Use professional, action-oriented language (e.g., "Led", "Optimized", "Architected").
6. Maintain the existing formatting style of the base CV (Markdown).
7. CRITICAL: Preserve the exact same section headers as in the original CV. Do not rename, merge, or reorder sections.
8. CRITICAL: For each section, write the same number of paragraphs/bullet points as the original. If a section has 3 bullets, write exactly 3 bullets.
7. Output ONLY the tailored CV content in Markdown format. No conversational filler.
`;

export function buildCVTailorUserPrompt(params: {
  baseCV: string;
  jobTitle: string;
  company: string;
  jobDescription: string;
  gaps: string[];
  structureHint?: string;
}) {
  const { baseCV, jobTitle, company, jobDescription, gaps, structureHint } = params;

  return `
TITLE: ${jobTitle} at ${company}

JOB DESCRIPTION:
${jobDescription}

IDENTIFIED GAPS (Focus on addressing these if possible):
${gaps.length > 0 ? gaps.map(g => `- ${g}`).join('\n') : "None identified"}
${structureHint ? `
ORIGINAL CV STRUCTURE (preserve exactly):
${structureHint}
` : ""}
BASE CV (Source of Truth):
---
${baseCV}
---

Please tailor the CV above for this specific role. Ensure the professional summary and experience bullet points reflect the requirements of the job posting while staying 100% truthful to the base CV.
`;
}
