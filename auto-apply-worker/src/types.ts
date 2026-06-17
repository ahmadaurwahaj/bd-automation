export type FieldSummary = {
  label: string;
  value: string;
  status: "filled" | "warning" | "skipped";
};

export type JobInput = {
  id: string;
  title: string;
  company: string;
  location?: string | null;
  applicationUrl: string;
  description: string;
};

export type ProfileInput = Record<string, unknown>;

export type PortalCredentialsInput = {
  username: string;
  password: string;
  loginUrl?: string | null;
};

export type WorkerSettings = {
  model: string;
  headless: boolean;
  maxSteps: number;
  stepTimeoutMs: number;
  reviewTtlMinutes: number;
};

export type PrepareRequest = {
  applicationId: string;
  automationSessionId: string;
  job: JobInput;
  profile: ProfileInput;
  cv: { id: string; text: string; pdfPath: string };
  portalCredentials?: PortalCredentialsInput | null;
  settings: WorkerSettings;
};

export type PrepareResponse = {
  status: "READY_FOR_REVIEW" | "NEEDS_USER_INPUT" | "FAILED";
  resolvedUrl?: string;
  screenshot?: string;
  fieldSummary?: FieldSummary[];
  warnings?: string[];
  errorCode?: string;
  errorMessage?: string;
};

export type SubmitRequest = {
  applicationId: string;
  automationSessionId: string;
};

export type InspectRequest = SubmitRequest & {
  mode?: "review" | "submit";
};

export type SubmitResponse = {
  status: "SUBMITTED" | "FAILED";
  confirmationRef?: string;
  errorCode?: string;
  errorMessage?: string;
};

export type ObservedField = {
  id: string;
  label: string;
  type: "text" | "email" | "tel" | "number" | "date" | "select" | "checkbox" | "radio" | "textarea" | "file";
  selector: string;
  value?: string;
  required: boolean;
  options?: string[];
  visible: boolean;
  disabled: boolean;
  readonly: boolean;
};

export type ObservedButton = {
  id: string;
  text: string;
  selector: string;
  visible: boolean;
  disabled: boolean;
  kind: "apply" | "next" | "submit" | "login" | "upload" | "other";
};

export type PageObservation = {
  url: string;
  title: string;
  visibleText: string;
  fields: ObservedField[];
  buttons: ObservedButton[];
  validationErrors: string[];
  tabCount: number;
  phase: "prepare" | "submit";
  lastActionResult?: string;
};

export type WorkerSession = {
  automationSessionId: string;
  applicationId: string;
  expiresAt: number;
  browserContextId: string;
};
