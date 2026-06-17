import type { Page } from "playwright";
import { GeminiPlanner } from "./gemini-planner.js";
import { buildAgentPrompt } from "./prompt-builder.js";
import { executeAction } from "./action-executor.js";
import { clearCookieConsent } from "./cookie-consent.js";
import { waitForCaptchaToClear } from "./captcha-wait.js";
import { observePage } from "./page-observer.js";
import {
  buildFieldSummary,
  isSubmitConfirmed,
  manualInputReasons,
  pageStateHash,
  requiredFieldsMissing,
} from "./form-verifier.js";
import type { ObservedField, PageObservation, PrepareRequest, PrepareResponse, ProfileInput, SubmitResponse } from "./types.js";

async function screenshotBase64(page: Page): Promise<string> {
  const buffer = await page.screenshot({ fullPage: true, type: "png" });
  return `data:image/png;base64,${buffer.toString("base64")}`;
}

function activePage(currentPage: Page): Page {
  const pages = currentPage.context().pages().filter((item) => !item.isClosed());
  return pages.at(-1) ?? currentPage;
}

function hasReviewableForm(observation: { fields: Array<{ visible: boolean }>; buttons: Array<{ kind: string; visible: boolean }> }): boolean {
  return (
    observation.fields.some((field) => field.visible) ||
    observation.buttons.some((button) => button.visible && button.kind === "upload")
  );
}

const EMPTY_FIELD_VALUES = new Set(["", "select", "choose", "bitte auswählen", "please select"]);

function profileString(profile: ProfileInput, keys: string[]): string | null {
  for (const key of keys) {
    const value = profile[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return null;
}

function joinProfileParts(profile: ProfileInput, keys: string[], separator: string): string | null {
  const parts = keys
    .map((key) => profileString(profile, [key]))
    .filter((value): value is string => Boolean(value));
  return parts.length > 0 ? parts.join(separator) : null;
}

function normalizeText(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function dateParts(value: string): { year: string; month: string; day: string } | null {
  const trimmed = value.trim();
  let match = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) return { year: match[1], month: match[2].padStart(2, "0"), day: match[3].padStart(2, "0") };
  match = trimmed.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (match) return { year: match[3], month: match[2].padStart(2, "0"), day: match[1].padStart(2, "0") };
  return null;
}

function formatDateForField(field: ObservedField, value: string): string {
  const parts = dateParts(value);
  if (!parts) return value;
  const label = normalizeText(field.label);
  if (field.type === "date") return `${parts.year}-${parts.month}-${parts.day}`;
  if (/tt\.mm\.jjjj|dd\.mm\.yyyy/.test(label)) return `${parts.day}.${parts.month}.${parts.year}`;
  if (/mm\/dd\/yyyy/.test(label)) return `${parts.month}/${parts.day}/${parts.year}`;
  return `${parts.year}-${parts.month}-${parts.day}`;
}

type InferredProfileValue = {
  value: string;
  source: string;
  checkedKeys: string[];
};

function profileValueForRequiredField(field: ObservedField, profile: ProfileInput): InferredProfileValue | null {
  const label = normalizeText(field.label);

  if (/vorname|first name|given name/.test(label)) {
    const checkedKeys = ["firstName", "fullName"];
    const firstName = profileString(profile, ["firstName"]);
    const fullName = profileString(profile, ["fullName"]);
    const value = firstName ?? fullName?.split(/\s+/)[0] ?? null;
    return value ? { value, source: firstName ? "firstName" : "fullName", checkedKeys } : null;
  }

  if (/nachname|last name|surname|family name/.test(label)) {
    const checkedKeys = ["lastName", "fullName"];
    const lastName = profileString(profile, ["lastName"]);
    const fullName = profileString(profile, ["fullName"]);
    const fullNameParts = fullName?.split(/\s+/).filter(Boolean) ?? [];
    const value = lastName ?? (fullNameParts.length > 1 ? fullNameParts.slice(1).join(" ") : null);
    return value ? { value, source: lastName ? "lastName" : "fullName", checkedKeys } : null;
  }

  if (/^name\b|full name|vollstandiger name|voller name/.test(label)) {
    const checkedKeys = ["fullName", "firstName", "lastName"];
    const value = profileString(profile, ["fullName"]) ?? joinProfileParts(profile, ["firstName", "lastName"], " ");
    return value ? { value, source: profileString(profile, ["fullName"]) ? "fullName" : "firstName,lastName", checkedKeys } : null;
  }

  if (/e-?mail|email/.test(label)) {
    const checkedKeys = ["email"];
    const value = profileString(profile, checkedKeys);
    return value ? { value, source: "email", checkedKeys } : null;
  }

  if (/telefon|phone|mobile|handy/.test(label)) {
    const checkedKeys = ["phone"];
    const value = profileString(profile, checkedKeys);
    return value ? { value, source: "phone", checkedKeys } : null;
  }

  if (/straße|strasse|street|address|anschrift/.test(label)) {
    const checkedKeys = ["address"];
    const value = profileString(profile, checkedKeys);
    return value ? { value, source: "address", checkedKeys } : null;
  }

  if (/plz|postal|postcode|zip/.test(label)) {
    const checkedKeys = ["postalCode"];
    const value = profileString(profile, checkedKeys);
    return value ? { value, source: "postalCode", checkedKeys } : null;
  }

  if (/^ort\b|wohnort|aktueller wohnsitz|current residence|residence|city/.test(label)) {
    const checkedKeys = ["city", "country"];
    const value = /aktueller wohnsitz|current residence|residence/.test(label)
      ? joinProfileParts(profile, ["city", "country"], ", ")
      : profileString(profile, ["city"]);
    return value ? { value, source: /,/.test(value) ? "city,country" : "city", checkedKeys } : null;
  }

  if (/arbeitsberechtigung|arbeitserlaubnis|work authorization|work authorisation|right to work|work permit/.test(label)) {
    const checkedKeys = ["rightToWork", "workPermit"];
    const value = profileString(profile, checkedKeys);
    return value ? { value, source: value === profileString(profile, ["rightToWork"]) ? "rightToWork" : "workPermit", checkedKeys } : null;
  }

  if (/staatsangehorigkeit|nationality|citizenship/.test(label)) {
    const checkedKeys = ["nationality", "country"];
    const value = profileString(profile, checkedKeys);
    return value ? { value, source: value === profileString(profile, ["nationality"]) ? "nationality" : "country", checkedKeys } : null;
  }

  if (/land|country/.test(label)) {
    const checkedKeys = ["country", "nationality"];
    const value = profileString(profile, checkedKeys);
    return value ? { value, source: value === profileString(profile, ["country"]) ? "country" : "nationality", checkedKeys } : null;
  }

  if (/fruhester eintritt|eintritt|available from|availability|start date|startdatum/.test(label)) {
    const checkedKeys = ["availableFrom"];
    const value = profileString(profile, checkedKeys);
    return value ? { value: formatDateForField(field, value), source: "availableFrom", checkedKeys } : null;
  }

  if (/gehaltswunsch|salary expectation|expected salary|salary|compensation/.test(label)) {
    const checkedKeys = ["salaryExpectationMax", "salaryExpectationMin"];
    const value = profileString(profile, checkedKeys);
    return value
      ? { value, source: value === profileString(profile, ["salaryExpectationMax"]) ? "salaryExpectationMax" : "salaryExpectationMin", checkedKeys }
      : null;
  }

  return null;
}

function emptyRequiredField(field: ObservedField): boolean {
  return (
    field.visible &&
    field.required &&
    !field.disabled &&
    !field.readonly &&
    field.type !== "file" &&
    EMPTY_FIELD_VALUES.has((field.value ?? "").trim().toLowerCase())
  );
}

async function fillKnownRequiredField(params: {
  page: Page;
  request: PrepareRequest;
  observation: PageObservation;
}): Promise<string | null> {
  const field = params.observation.fields.find((item) => {
    if (!emptyRequiredField(item)) return false;
    return Boolean(profileValueForRequiredField(item, params.request.profile));
  });
  if (!field) return null;

  const inferred = profileValueForRequiredField(field, params.request.profile);
  if (!inferred) return null;

  const actionType = field.type === "select" || field.type === "radio" || field.type === "checkbox" ? "select" : "fill";
  const result = await executeAction({
    page: params.page,
    observation: params.observation,
    request: params.request,
    action:
      actionType === "select"
        ? {
            type: "select",
            target: { kind: "field_id", fieldId: field.id },
            value: inferred.value,
          }
        : {
            type: "fill",
            target: { kind: "field_id", fieldId: field.id },
            value: inferred.value,
          },
  });
  return `Auto-filled required ${field.label || field.id} from profile: ${result}`;
}

function hasForwardNavigation(observation: { buttons: Array<{ kind: string; visible: boolean; disabled: boolean; text: string }> }): boolean {
  return observation.buttons.some((button) => {
    if (!button.visible || button.disabled) return false;
    const text = button.text.toLowerCase();
    return (
      button.kind === "next" ||
      /next|continue|weiter|fortfahren|speichern und weiter|save and continue|review|prüfen|preview/.test(text)
    );
  });
}

function isReviewStep(observation: {
  visibleText: string;
  buttons: Array<{ kind: string; visible: boolean; text: string }>;
  fields?: Array<{ visible: boolean; type: string; disabled: boolean; readonly: boolean }>;
}): boolean {
  const text = observation.visibleText.toLowerCase();
  const hasEditableFormFields = observation.fields?.some(
    (field) => field.visible && field.type !== "file" && !field.disabled && !field.readonly
  ) ?? false;
  const hasReviewText =
    /review and send|review and submit|review your application|confirm application|application summary|zusammenfassung|überprüfen|prüfen und senden|bewerbung überprüfen/.test(text);
  const hasSubmitButton = observation.buttons.some((button) => {
    if (!button.visible) return false;
    const buttonText = button.text.toLowerCase();
    return (
      button.kind === "submit" ||
      /submit|send application|send|senden|abschicken|bewerbung senden|confirm and submit/.test(buttonText)
    );
  });
  if (hasEditableFormFields && !hasReviewText) return false;
  return hasReviewText || (hasSubmitButton && !hasEditableFormFields);
}

async function clearBlockingCookieConsent(page: Page): Promise<{
  blocked: boolean;
  message: string;
}> {
  const result = await clearCookieConsent(page);
  if (!result.detected) return { blocked: false, message: "" };
  if (result.cleared) {
    return {
      blocked: false,
      message: result.dismissed ? "Dismissed cookie consent." : "Cookie consent already cleared.",
    };
  }
  return {
    blocked: true,
    message: `Cookie consent is blocking the page${result.reason ? `: ${result.reason}` : ""}.`,
  };
}

function cookieActionMessage(cookie: { blocked: boolean; message: string }): string {
  if (!cookie.message) return "";
  if (cookie.blocked) return `${cookie.message}; continuing and will retry before clicks.`;
  return cookie.message;
}

export async function runPrepareAgent(params: {
  page: Page;
  request: PrepareRequest;
  apiKey: string;
}): Promise<PrepareResponse> {
  let { page } = params;
  const { request, apiKey } = params;
  const planner = new GeminiPlanner(apiKey, request.settings.model);
  let lastActionResult = "";
  const seen = new Map<string, number>();

  await page.goto(request.job.applicationUrl, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(3_000);
  const initialCookie = await clearBlockingCookieConsent(page);
  if (initialCookie.message) {
    lastActionResult = cookieActionMessage(initialCookie);
  }
  const initialCaptcha = await waitForCaptchaToClear({
    page,
    onDetected: (state) => {
      lastActionResult = `Waiting for human verification to clear${state.reason ? `: ${state.reason}` : ""}.`;
    },
  });
  if (!initialCaptcha.cleared) {
    return {
      status: "NEEDS_USER_INPUT",
      errorCode: "CAPTCHA",
      errorMessage: "CAPTCHA or human verification is still blocking the page.",
      screenshot: await screenshotBase64(page),
      fieldSummary: [],
      warnings: [initialCaptcha.reason ?? "CAPTCHA detected"],
    };
  }
  if (initialCaptcha.detected) {
    lastActionResult = "Waited for user to solve CAPTCHA.";
  }

  for (let step = 1; step <= request.settings.maxSteps; step += 1) {
    const cookie = await clearBlockingCookieConsent(page);
    if (cookie.message) {
      lastActionResult = cookieActionMessage(cookie);
    }
    const captcha = await waitForCaptchaToClear({
      page,
      onDetected: (state) => {
        lastActionResult = `Waiting for human verification to clear${state.reason ? `: ${state.reason}` : ""}.`;
      },
    });
    if (!captcha.cleared) {
      const observation = await observePage(page, "prepare", lastActionResult);
      return {
        status: "NEEDS_USER_INPUT",
        errorCode: "CAPTCHA",
        errorMessage: "CAPTCHA or human verification is still blocking the page.",
        screenshot: await screenshotBase64(page),
        fieldSummary: buildFieldSummary(observation),
        warnings: [captcha.reason ?? "CAPTCHA detected", ...observation.validationErrors],
      };
    }
    if (captcha.detected) {
      lastActionResult = "Waited for user to solve CAPTCHA.";
    }
    const observation = await observePage(page, "prepare", lastActionResult);
    const autoFillResult = await fillKnownRequiredField({ page, request, observation });
    if (autoFillResult) {
      lastActionResult = autoFillResult;
      await page.waitForTimeout(500);
      continue;
    }
    const hash = pageStateHash(observation);
    const seenCount = (seen.get(hash) ?? 0) + 1;
    seen.set(hash, seenCount);
    if (seenCount >= 3) {
      if (hasForwardNavigation(observation)) {
        lastActionResult = "The page did not change; choose a visible Next or Continue action to move to the next application step.";
      } else {
        const reasons = manualInputReasons(observation);
        const reasonText = reasons.length > 0
          ? reasons.join("; ")
          : "No visible Next/Continue action was available and the page did not change.";
        return {
          status: "NEEDS_USER_INPUT",
          errorCode: "STUCK",
          errorMessage: `Manual input needed: ${reasonText}`,
          screenshot: await screenshotBase64(page),
          fieldSummary: buildFieldSummary(observation),
          warnings: reasons,
        };
      }
    }

    const prompt = buildAgentPrompt({ request, observation, step });
    const decision = await planner.plan(prompt);
    const action = decision.action;

    if (action.type === "ready_for_review") {
      if (!hasReviewableForm(observation)) {
        lastActionResult = "Cannot show review yet because no application form fields are visible.";
        await page.waitForTimeout(1_000);
        continue;
      }
      if (!isReviewStep(observation)) {
        lastActionResult = "Do not show review yet; continue through the multi-step application until the final review or submit step is visible.";
        await page.waitForTimeout(1_000);
        continue;
      }
      const missing = requiredFieldsMissing(observation);
      if (missing.length > 0) {
        return {
          status: "NEEDS_USER_INPUT",
          errorCode: "UNKNOWN_REQUIRED_FIELD",
          errorMessage: `Required fields still need input: ${missing.join(", ")}`,
          screenshot: await screenshotBase64(page),
          fieldSummary: buildFieldSummary(observation),
          warnings: missing,
        };
      }
      return {
        status: "READY_FOR_REVIEW",
        resolvedUrl: observation.url,
        screenshot: await screenshotBase64(page),
        fieldSummary: buildFieldSummary(observation),
        warnings: observation.validationErrors,
      };
    }

    if (action.type === "fail") {
      return {
        status: action.code === "NEEDS_USER_INPUT" || action.code === "CAPTCHA" ? "NEEDS_USER_INPUT" : "FAILED",
        errorCode: action.code,
        errorMessage: action.message,
        screenshot: await screenshotBase64(page),
        fieldSummary: buildFieldSummary(observation),
        warnings: observation.validationErrors,
      };
    }

    if (action.type === "finish") {
      return {
        status: action.result === "NEEDS_USER_INPUT" || action.result === "CAPTCHA" ? "NEEDS_USER_INPUT" : "FAILED",
        errorCode: action.result,
        errorMessage: action.message ?? `Unexpected finish result during prepare: ${action.result}`,
        screenshot: await screenshotBase64(page),
        fieldSummary: buildFieldSummary(observation),
        warnings: observation.validationErrors,
      };
    }

    lastActionResult = await executeAction({ page, action, observation, request });
    page = activePage(page);
    const postActionCookie = await clearBlockingCookieConsent(page);
    if (postActionCookie.message) {
      lastActionResult = `${lastActionResult}; ${cookieActionMessage(postActionCookie)}`;
    }
    const postActionCaptcha = await waitForCaptchaToClear({
      page,
      onDetected: (state) => {
        lastActionResult = `${lastActionResult}; waiting for human verification to clear${state.reason ? `: ${state.reason}` : ""}.`;
      },
    });
    if (!postActionCaptcha.cleared) {
      const nextObservation = await observePage(page, "prepare", lastActionResult);
      return {
        status: "NEEDS_USER_INPUT",
        errorCode: "CAPTCHA",
        errorMessage: "CAPTCHA or human verification is still blocking the page.",
        screenshot: await screenshotBase64(page),
        fieldSummary: buildFieldSummary(nextObservation),
        warnings: [postActionCaptcha.reason ?? "CAPTCHA detected", ...nextObservation.validationErrors],
      };
    }
    if (postActionCaptcha.detected) {
      lastActionResult = `${lastActionResult}; waited for user to solve CAPTCHA.`;
    }
    await page.waitForTimeout(500);
  }

  const observation = await observePage(page, "prepare", lastActionResult);
  return {
    status: "FAILED",
    errorCode: "STUCK",
    errorMessage: "Auto-apply reached the max step limit.",
    screenshot: await screenshotBase64(page),
    fieldSummary: buildFieldSummary(observation),
    warnings: observation.validationErrors,
  };
}

export async function runSubmitAgent(inputPage: Page): Promise<SubmitResponse> {
  let page = activePage(inputPage);
  const cookie = await clearBlockingCookieConsent(page);
  if (cookie.blocked) {
    return {
      status: "FAILED",
      errorCode: "NEEDS_USER_INPUT",
      errorMessage: cookie.message,
    };
  }
  const beforeSubmitCaptcha = await waitForCaptchaToClear({ page });
  if (!beforeSubmitCaptcha.cleared) {
    return {
      status: "FAILED",
      errorCode: "CAPTCHA",
      errorMessage: "CAPTCHA or human verification is still blocking the page.",
    };
  }
  const observation = await observePage(page, "submit");
  if (isSubmitConfirmed(observation)) {
    return {
      status: "SUBMITTED",
      confirmationRef: observation.visibleText.slice(0, 160),
    };
  }
  const submitButton =
    observation.buttons.find((button) => button.kind === "submit" && button.visible && !button.disabled) ??
    observation.buttons.find((button) => /send|submit|senden|bewerbung/.test(button.text.toLowerCase()));

  if (!submitButton) {
    return { status: "FAILED", errorCode: "SUBMIT_FAILED", errorMessage: "Could not find final submit button." };
  }

  const preSubmitCookie = await clearBlockingCookieConsent(page);
  if (preSubmitCookie.blocked) {
    return {
      status: "FAILED",
      errorCode: "NEEDS_USER_INPUT",
      errorMessage: preSubmitCookie.message,
    };
  }
  await page.locator(submitButton.selector).first().click({ timeout: 10_000 }).catch(async (error) => {
    const message = error instanceof Error ? error.message : "";
    if (!/intercepts pointer events|Timeout|not visible|not stable/i.test(message)) throw error;
    await clearBlockingCookieConsent(page);
    await page.locator(submitButton.selector).first().click({ timeout: 10_000 });
  });
  page = activePage(page);
  try {
    await page.waitForLoadState("domcontentloaded", { timeout: 15_000 });
  } catch {
    await page.waitForTimeout(2_000);
  }
  const afterClickCaptcha = await waitForCaptchaToClear({ page });
  if (!afterClickCaptcha.cleared) {
    return {
      status: "FAILED",
      errorCode: "CAPTCHA",
      errorMessage: "CAPTCHA or human verification is still blocking submission.",
    };
  }

  let afterSubmit = await observePage(page, "submit");
  for (let attempt = 0; attempt < 5 && !isSubmitConfirmed(afterSubmit); attempt += 1) {
    await page.waitForTimeout(1_500);
    page = activePage(page);
    afterSubmit = await observePage(page, "submit");
  }
  if (isSubmitConfirmed(afterSubmit)) {
    return {
      status: "SUBMITTED",
      confirmationRef: afterSubmit.visibleText.slice(0, 160),
    };
  }

  return {
    status: "FAILED",
    errorCode: "SUBMIT_FAILED",
    errorMessage: afterSubmit.validationErrors[0] ?? "The portal did not show a submission confirmation.",
  };
}

export async function inspectSubmissionState(inputPage: Page): Promise<SubmitResponse> {
  const page = activePage(inputPage);
  const observation = await observePage(page, "submit");
  if (isSubmitConfirmed(observation)) {
    return {
      status: "SUBMITTED",
      confirmationRef: observation.visibleText.slice(0, 160),
    };
  }

  return {
    status: "FAILED",
    errorCode: "NOT_SUBMITTED",
    errorMessage: "The portal does not show a submitted confirmation yet.",
  };
}

export async function inspectReviewState(inputPage: Page): Promise<PrepareResponse> {
  const page = activePage(inputPage);
  await clearCookieConsent(page);
  const observation = await observePage(page, "prepare", "Inspecting current application state.");
  if (isReviewStep(observation)) {
    return {
      status: "READY_FOR_REVIEW",
      resolvedUrl: observation.url,
      screenshot: await screenshotBase64(page),
      fieldSummary: buildFieldSummary(observation),
      warnings: observation.validationErrors,
    };
  }

  return {
    status: "FAILED",
    errorCode: "NOT_READY_FOR_REVIEW",
    errorMessage: "The application is not on a final review/send step yet.",
    screenshot: await screenshotBase64(page),
    fieldSummary: buildFieldSummary(observation),
    warnings: observation.validationErrors,
  };
}
