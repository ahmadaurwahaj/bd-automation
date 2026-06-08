import type { ExtractedJob } from "../content/types";
import type { PageSnapshot } from "../content/snapshot/pageSnapshot";

const JOBOS_BASE_URL = import.meta.env.VITE_JOBOS_BASE_URL ?? "http://localhost:3000";

export type SyncResponse =
  | {
      status: "created";
      job: {
        id: string;
        title: string;
        company: string;
        applicationUrl: string;
        sourceUrl: string | null;
        matchScore: number | null;
        matchReasons: string[];
        gaps: string[];
        matchBreakdown?: Record<string, number | null> | null;
        matchConfidence?: number | null;
        matchWarnings?: string[];
        matchScoringVersion?: string | null;
        viewUrl: string;
      };
      warning?: string;
    }
  | {
      status: "duplicate";
      job: {
        id: string;
        title: string;
        company: string;
        matchScore: number | null;
        matchReasons?: string[];
        gaps?: string[];
        matchBreakdown?: Record<string, number | null> | null;
        matchConfidence?: number | null;
        matchWarnings?: string[];
        matchScoringVersion?: string | null;
        viewUrl: string;
      };
    };

export type ExistingJobResponse =
  | Extract<SyncResponse, { status: "duplicate" }>
  | { status: "not_found" };

export interface AiExtractionResponse {
  status: "extracted";
  extractor: "ai";
  job: ExtractedJob;
  confidence: number | null;
  warnings: string[];
}

export function jobosUrl(path: string) {
  return new URL(path, JOBOS_BASE_URL).toString();
}

export async function getSessionStatus() {
  const response = await fetch(jobosUrl("/api/extension/session"), {
    credentials: "include",
  });

  return { authenticated: response.ok };
}

export async function checkExistingJob(job: Pick<ExtractedJob, "applicationUrl" | "sourceUrl">): Promise<ExistingJobResponse> {
  const url = new URL(jobosUrl("/api/extension/jobs"));
  url.searchParams.set("applicationUrl", job.applicationUrl);
  url.searchParams.set("sourceUrl", job.sourceUrl);

  const response = await fetch(url.toString(), {
    credentials: "include",
  });

  const body = await response.json().catch(() => ({}));

  if (response.status === 401) {
    throw new Error("Log in to JobOS to start saving jobs");
  }

  if (!response.ok) {
    throw new Error(typeof body.error === "string" ? body.error : "Could not check this job");
  }

  return body as ExistingJobResponse;
}

export async function syncJob(job: ExtractedJob): Promise<SyncResponse> {
  const response = await fetch(jobosUrl("/api/extension/jobs"), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ job }),
  });

  const body = await response.json().catch(() => ({}));

  if (response.status === 401) {
    throw new Error("Log in to JobOS to start saving jobs");
  }

  if (!response.ok) {
    throw new Error(typeof body.error === "string" ? body.error : "Could not save this job");
  }

  return body as SyncResponse;
}

export async function extractJobWithAi(snapshot: PageSnapshot): Promise<AiExtractionResponse> {
  const response = await fetch(jobosUrl("/api/extension/extract-job"), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ snapshot }),
  });

  const body = await response.json().catch(() => ({}));

  if (response.status === 401) {
    throw new Error("Log in to JobOS to start saving jobs");
  }

  if (!response.ok) {
    const message = typeof body.error === "string" ? body.error : "Could not extract this job with AI";
    throw new Error(message);
  }

  return body as AiExtractionResponse;
}
