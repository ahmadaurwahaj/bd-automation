// src/lib/apply/errors.ts
// Stable error codes for the auto-apply pipeline.
// API routes and job runners use these codes; UI maps them to user-friendly messages.

export type ApplyErrorCode =
  | "MISSING_GEMINI_KEY"
  | "MISSING_BROWSERBASE_KEY"
  | "MISSING_TAILORED_CV"
  | "PORTAL_CONNECTION_REQUIRED"
  | "PORTAL_BLOCKED"
  | "LOGIN_REQUIRED"
  | "LOGIN_FAILED"
  | "PORTAL_CREDENTIALS_INVALID"
  | "PORTAL_VERIFICATION_REQUIRED"
  | "OTP_REQUIRED"
  | "CAPTCHA_REQUIRED"
  | "FORM_NOT_FOUND"
  | "UNKNOWN_REQUIRED_FIELD"
  | "SESSION_EXPIRED"
  | "SUBMIT_FAILED";

export class ApplyError extends Error {
  public readonly code: ApplyErrorCode;

  constructor(code: ApplyErrorCode, message: string) {
    super(message);
    this.name = "ApplyError";
    this.code = code;
  }
}

export function toErrorCode(err: unknown): ApplyErrorCode {
  if (err instanceof ApplyError) return err.code;
  return "SUBMIT_FAILED";
}

export const ERROR_MESSAGES: Record<ApplyErrorCode, string> = {
  MISSING_GEMINI_KEY: "No Gemini API key found. Add one in Settings → API Keys.",
  MISSING_BROWSERBASE_KEY: "No Browserbase API key found. Add BROWSERBASE_API_KEY before running auto-apply.",
  MISSING_TAILORED_CV: "No tailored CV found for this job. Craft your CV first.",
  PORTAL_CONNECTION_REQUIRED: "This portal requires login credentials. Connect it in Settings → Portals.",
  PORTAL_BLOCKED: "This portal does not support automated applications.",
  LOGIN_REQUIRED: "Portal login is required. Please connect this portal in Settings.",
  LOGIN_FAILED: "Portal login failed. Check the saved credentials in Settings → Portals.",
  PORTAL_CREDENTIALS_INVALID: "Saved portal credentials could not be used. Re-enter them in Settings → Portals.",
  PORTAL_VERIFICATION_REQUIRED: "Portal verification is required. Complete it in the browser session.",
  OTP_REQUIRED: "A one-time password is required. Check the browser frame to complete verification.",
  CAPTCHA_REQUIRED: "A CAPTCHA challenge was detected. Please solve it in the browser frame.",
  FORM_NOT_FOUND: "Could not find an application form on this page.",
  UNKNOWN_REQUIRED_FIELD: "A required field could not be filled automatically.",
  SESSION_EXPIRED: "The browser session expired. Click Submit to re-prepare and submit automatically.",
  SUBMIT_FAILED: "The submission failed. Please try again or apply manually.",
};
