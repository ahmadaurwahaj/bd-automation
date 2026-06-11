import { z } from "zod";
import type { Stagehand } from "@browserbasehq/stagehand";
import type { Job, Profile } from "@/generated/prisma";
import type { CandidatePayload } from "./candidate-payload";
import type { ExtractedField } from "./form-extraction";

const screeningAnswerSchema = z.object({
  answers: z.array(
    z.object({
      question: z.string(),
      answer: z.string(),
    })
  ),
});

const SENSITIVE_LABEL_PATTERNS = [
  /visa/i,
  /sponsor/i,
  /work authorization/i,
  /arbeitsberechtigung/i,
  /salary history/i,
  /criminal/i,
  /background check/i,
  /disability/i,
  /gender/i,
  /veteran/i,
  /diversity/i,
  /eeo/i,
  /reference/i,
];

const STANDARD_LABEL_PATTERNS = [
  /vorname|first name|given name/i,
  /nachname|last name|surname|family name/i,
  /e-?mail|email/i,
  /telefon|phone|mobile|handy/i,
  /verf(ü|u)gbar ab|available from|notice period/i,
  /aktueller wohnsitz|current residence|location|city/i,
  /gehaltsvorstellung|salary expectation|expected salary/i,
  /linkedin|xing|github|portfolio|website/i,
  /motivation|cover letter|anschreiben/i,
];

export function findRequiredScreeningQuestions(fields: ExtractedField[]) {
  return fields
    .filter((field) => field.required)
    .filter((field) => ["text", "textarea", "unknown"].includes(field.type))
    .map((field) => field.label.trim())
    .filter(Boolean)
    .filter((label) => !STANDARD_LABEL_PATTERNS.some((pattern) => pattern.test(label)))
    .filter((label) => !SENSITIVE_LABEL_PATTERNS.some((pattern) => pattern.test(label)));
}

export async function generateScreeningAnswers(params: {
  stagehand: Stagehand;
  questions: string[];
  job: Pick<Job, "title" | "company" | "description" | "location" | "remotePolicy" | "employmentType">;
  profile: Partial<Profile> | null;
  payload: CandidatePayload;
  cvText: string;
}): Promise<Record<string, string>> {
  const questions = [...new Set(params.questions.map((question) => question.trim()).filter(Boolean))];
  if (questions.length === 0) return {};

  const result = await params.stagehand.extract(
    [
      "Answer the required job application screening questions using only the candidate profile, tailored CV, and job context below.",
      "Return one concise answer per question.",
      "Use the same language as the question when clear.",
      "Do not invent degrees, certifications, employers, dates, work authorization, salary history, disability/diversity status, or references.",
      "If the available information is limited, give a truthful general answer based on the candidate's software engineering profile.",
      "",
      `Questions:\n${questions.map((question) => `- ${question}`).join("\n")}`,
      "",
      "Job:",
      JSON.stringify({
        title: params.job.title,
        company: params.job.company,
        location: params.job.location,
        remotePolicy: params.job.remotePolicy,
        employmentType: params.job.employmentType,
        description: params.job.description.slice(0, 6_000),
      }),
      "",
      "Candidate profile:",
      JSON.stringify({
        fullName: params.payload.fullName,
        currentRole: params.payload.currentRole,
        yearsExperience: params.payload.yearsExperience,
        city: params.payload.city,
        country: params.payload.country,
        technicalSkills: params.profile?.technicalSkills ?? [],
        softSkills: params.profile?.softSkills ?? [],
        languages: params.profile?.languages ?? null,
        professionalSummary: params.profile?.professionalSummary ?? null,
        motivationSummary: params.profile?.motivationSummary ?? null,
      }),
      "",
      `Tailored CV excerpt:\n${params.cvText.slice(0, 6_000)}`,
    ].join("\n"),
    screeningAnswerSchema
  );

  return Object.fromEntries(
    result.answers
      .map((answer) => [answer.question.trim(), answer.answer.trim()] as const)
      .filter(([, answer]) => answer.length > 0)
  );
}
