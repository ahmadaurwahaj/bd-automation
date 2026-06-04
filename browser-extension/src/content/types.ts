export type RemotePolicy = "remote" | "hybrid" | "onsite" | "flexible";

export interface ExtractedJob {
  title: string;
  company: string;
  location: string | null;
  remotePolicy: RemotePolicy | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: "annual" | "monthly" | "hourly" | null;
  employmentType: string | null;
  postedAt: string | null;
  description: string;
  applicationUrl: string;
  source: string;
  scrapedAt: string;
}

export interface ExtractionSuccess {
  ok: true;
  job: ExtractedJob;
}

export interface ExtractionFailure {
  ok: false;
  reason: "not-job-page" | "unsupported-page" | "error";
  message: string;
}

export type ExtractionResult = ExtractionSuccess | ExtractionFailure;

export interface ExtractJobMessage {
  type: "JOBOS_EXTRACT_JOB";
}
