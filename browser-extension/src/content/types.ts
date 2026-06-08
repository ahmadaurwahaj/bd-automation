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
  sourceUrl: string;
  source: string;
  scrapedAt: string;
}
