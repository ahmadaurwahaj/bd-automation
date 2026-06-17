import type { Job, Profile, CV } from "@/generated/prisma";

type WorkerSettings = {
  model: string;
  headless: boolean;
  maxSteps: number;
  stepTimeoutMs: number;
  reviewTtlMinutes: number;
};

type WorkerPrepareResponse = {
  status: "READY_FOR_REVIEW" | "NEEDS_USER_INPUT" | "FAILED";
  resolvedUrl?: string;
  screenshot?: string;
  fieldSummary?: Array<{ label: string; value: string; status: "filled" | "warning" | "skipped" }>;
  warnings?: string[];
  errorCode?: string;
  errorMessage?: string;
};

type WorkerSubmitResponse = {
  status: "SUBMITTED" | "FAILED";
  confirmationRef?: string;
  errorCode?: string;
  errorMessage?: string;
};

type WorkerPortalCredentials = {
  username: string;
  password: string;
  loginUrl?: string | null;
};

function workerUrl(path: string): string {
  const base = process.env.AUTO_APPLY_WORKER_URL ?? "http://localhost:4100";
  return `${base.replace(/\/$/, "")}${path}`;
}

function workerHeaders(): HeadersInit {
  const headers: HeadersInit = { "Content-Type": "application/json" };
  if (process.env.AUTO_APPLY_WORKER_TOKEN) {
    headers.Authorization = `Bearer ${process.env.AUTO_APPLY_WORKER_TOKEN}`;
  }
  return headers;
}

function workerSettings(): WorkerSettings {
  return {
    model: process.env.AUTO_APPLY_MODEL ?? "gemini-3.1-flash-lite",
    headless: process.env.AUTO_APPLY_HEADLESS === "true",
    maxSteps: Number(process.env.AUTO_APPLY_MAX_STEPS ?? 60),
    stepTimeoutMs: Number(process.env.AUTO_APPLY_STEP_TIMEOUT_MS ?? 20000),
    reviewTtlMinutes: Number(process.env.AUTO_APPLY_REVIEW_TTL_MINUTES ?? 10),
  };
}

async function parseWorkerResponse<T>(res: Response): Promise<T | WorkerPrepareResponse> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const rawError = typeof data.error === "string" ? data.error : undefined;
    return {
      status: "FAILED",
      errorCode: data.errorCode ?? (rawError && /^[A-Z_]+$/.test(rawError) ? rawError : "WORKER_FAILED"),
      errorMessage:
        data.errorMessage ??
        data.message ??
        (rawError && !/^[A-Z_]+$/.test(rawError) ? rawError : undefined) ??
        `Local Playwright worker returned HTTP ${res.status}.`,
    };
  }
  return data as T;
}

export async function prepareWithLocalPlaywright(params: {
  applicationId: string;
  automationSessionId: string;
  job: Job;
  profile: Profile | null;
  userEmail: string;
  tailoredCV: CV;
  portalCredentials?: WorkerPortalCredentials | null;
}): Promise<WorkerPrepareResponse> {
  try {
    const res = await fetch(workerUrl(`/worker/applications/${params.applicationId}/prepare`), {
      method: "POST",
      headers: workerHeaders(),
      body: JSON.stringify({
        applicationId: params.applicationId,
        automationSessionId: params.automationSessionId,
        job: {
          id: params.job.id,
          title: params.job.title,
          company: params.job.company,
          location: params.job.location,
          applicationUrl: params.job.applicationUrl,
          description: params.job.description,
        },
        profile: {
          ...(params.profile ?? {}),
          email: (params.profile as { email?: string } | null)?.email ?? params.userEmail,
        },
        cv: {
          id: params.tailoredCV.id,
          text: params.tailoredCV.content,
          pdfPath: params.tailoredCV.fileUrl ?? "",
        },
        portalCredentials: params.portalCredentials ?? null,
        settings: workerSettings(),
      }),
    });
    return await parseWorkerResponse<WorkerPrepareResponse>(res) as WorkerPrepareResponse;
  } catch (error) {
    return {
      status: "FAILED",
      errorCode: "WORKER_UNREACHABLE",
      errorMessage:
        error instanceof Error
          ? `Local Playwright worker is not reachable: ${error.message}`
          : "Local Playwright worker is not reachable.",
    };
  }
}

export async function submitWithLocalPlaywright(params: {
  applicationId: string;
  automationSessionId: string;
}): Promise<WorkerSubmitResponse> {
  try {
    const res = await fetch(workerUrl(`/worker/applications/${params.applicationId}/submit`), {
      method: "POST",
      headers: workerHeaders(),
      body: JSON.stringify(params),
    });
    return await parseWorkerResponse<WorkerSubmitResponse>(res) as WorkerSubmitResponse;
  } catch (error) {
    return {
      status: "FAILED",
      errorCode: "WORKER_UNREACHABLE",
      errorMessage:
        error instanceof Error
          ? `Local Playwright worker is not reachable: ${error.message}`
          : "Local Playwright worker is not reachable.",
    };
  }
}

export async function inspectLocalPlaywrightSession(params: {
  applicationId: string;
  automationSessionId: string;
  mode?: "review" | "submit";
}): Promise<WorkerSubmitResponse | WorkerPrepareResponse> {
  try {
    const res = await fetch(workerUrl(`/worker/applications/${params.applicationId}/inspect`), {
      method: "POST",
      headers: workerHeaders(),
      body: JSON.stringify(params),
    });
    return await parseWorkerResponse<WorkerSubmitResponse | WorkerPrepareResponse>(res) as WorkerSubmitResponse | WorkerPrepareResponse;
  } catch (error) {
    return {
      status: "FAILED",
      errorCode: "WORKER_UNREACHABLE",
      errorMessage:
        error instanceof Error
          ? `Local Playwright worker is not reachable: ${error.message}`
          : "Local Playwright worker is not reachable.",
    };
  }
}

export async function cancelLocalPlaywrightSession(params: {
  applicationId: string;
  automationSessionId: string;
}): Promise<void> {
  await fetch(workerUrl(`/worker/applications/${params.applicationId}/cancel`), {
    method: "POST",
    headers: workerHeaders(),
    body: JSON.stringify(params),
  }).catch(() => null);
}
