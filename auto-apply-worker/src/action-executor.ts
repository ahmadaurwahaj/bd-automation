import type { Page } from "playwright";
import type { AgentAction } from "./action-schema.js";
import { clearCookieConsent } from "./cookie-consent.js";
import type { ObservedField, PageObservation, PrepareRequest } from "./types.js";

function selectorForAction(action: AgentAction, observation: PageObservation): string | null {
  if (!("target" in action)) return null;
  const target = action.target;
  if (target.kind === "selector") return target.selector;
  if (target.kind === "field_id") {
    return observation.fields.find((field) => field.id === target.fieldId)?.selector ?? null;
  }
  return observation.buttons.find((button) => button.id === target.buttonId)?.selector ?? null;
}

function fieldForAction(action: AgentAction, observation: PageObservation): ObservedField | null {
  if (!("target" in action)) return null;
  const target = action.target;
  if (target.kind !== "field_id") return null;
  return observation.fields.find((field) => field.id === target.fieldId) ?? null;
}

function positiveSelection(value: string): boolean {
  return /^(yes|true|ja|authorized|authorised|berechtigt|eu citizen|blue card)/i.test(value.trim());
}

function normalizeDateValue(value: string): string {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

  const dotted = trimmed.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (dotted) {
    const [, day, month, year] = dotted;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }

  const us = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (us) {
    const [, month, day, year] = us;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }

  return trimmed;
}

function normalizeNumberValue(value: string): string {
  const match = value.replace(",", ".").match(/-?\d+(\.\d+)?/);
  return match?.[0] ?? value.trim();
}

function normalizeFillValue(field: ObservedField | null, value: string): string {
  if (field?.type === "date") return normalizeDateValue(value);
  if (field?.type === "number") return normalizeNumberValue(value);
  return value;
}

async function clearCookiesBeforeAction(page: Page): Promise<string> {
  const result = await clearCookieConsent(page);
  return result.dismissed ? "Dismissed cookie consent before action. " : "";
}

async function clickWithCookieHandling(page: Page, selector: string): Promise<string> {
  let prefix = await clearCookiesBeforeAction(page);
  const locator = page.locator(selector).first();
  try {
    await locator.click({ timeout: 10_000 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!/intercepts pointer events|Timeout|not visible|not stable/i.test(message)) throw error;
    const retryResult = await clearCookieConsent(page);
    if (retryResult.dismissed) prefix += "Dismissed cookie consent and retried. ";
    await locator.click({ timeout: 10_000 });
  }
  return prefix;
}

function normalizeOptionText(value: string): string {
  return value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function optionCandidates(value: string): string[] {
  const normalized = normalizeOptionText(value);
  const synonyms: Record<string, string[]> = {
    deutschland: ["Deutschland", "Germany", "German"],
    germany: ["Germany", "Deutschland", "German"],
    deutsch: ["Deutsch", "German", "Germany", "Deutschland"],
    german: ["German", "Deutsch", "Germany", "Deutschland"],
    yes: ["Yes", "Ja", "ja", "true"],
    ja: ["Ja", "ja", "Yes", "true"],
    true: ["true", "Ja", "Yes", "ja"],
    no: ["No", "Nein", "nein", "false"],
    nein: ["Nein", "nein", "No", "false"],
    false: ["false", "Nein", "No", "nein"],
  };
  return [value, ...(synonyms[normalized] ?? [])];
}

async function selectDropdownOption(params: {
  page: Page;
  selector: string;
  field: ObservedField | null;
  value: string;
}): Promise<string> {
  const { page, selector, field, value } = params;
  const locator = page.locator(selector).first();
  const candidates = [
    ...optionCandidates(value),
    ...(field?.options ?? []).filter((option) => {
      const normalizedOption = normalizeOptionText(option);
      return optionCandidates(value).some((candidate) => {
        const normalizedCandidate = normalizeOptionText(candidate);
        return normalizedOption.includes(normalizedCandidate) || normalizedCandidate.includes(normalizedOption);
      });
    }),
  ];

  for (const candidate of [...new Set(candidates)]) {
    try {
      await locator.selectOption({ label: candidate }, { timeout: 2_000 });
      return `Selected ${candidate}`;
    } catch {
      try {
        await locator.selectOption(candidate, { timeout: 2_000 });
        return `Selected ${candidate}`;
      } catch {
        // Try next candidate.
      }
    }
  }

  const prefix = await clickWithCookieHandling(page, selector);
  return `${prefix}Opened dropdown ${selector}`;
}

async function uploadFileToField(params: {
  page: Page;
  selector: string;
  request: PrepareRequest;
  fileKind?: "cv" | "cover_letter";
}): Promise<string> {
  const { page, selector, request, fileKind = "cv" } = params;
  const filePath = fileKind === "cv" ? request.cv.pdfPath : "";
  if (!filePath) return `No ${fileKind} file path available.`;
  await page.locator(selector).first().setInputFiles(filePath, { timeout: 10_000 });
  return `Uploaded ${fileKind}`;
}

export async function executeAction(params: {
  page: Page;
  action: AgentAction;
  observation: PageObservation;
  request: PrepareRequest;
}): Promise<string> {
  const { page, action, observation, request } = params;

  if (observation.phase === "prepare" && action.type === "submit") {
    return "Rejected submit action during prepare phase.";
  }

  switch (action.type) {
    case "navigate":
      await page.goto(action.url, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(3_000);
      await clearCookieConsent(page);
      return `Navigated to ${action.url}`;
    case "click": {
      const selector = selectorForAction(action, observation);
      if (!selector) return "Could not resolve click target.";
      const field = fieldForAction(action, observation);
      if (field?.type === "file") {
        return uploadFileToField({ page, selector, request });
      }
      const prefix = await clickWithCookieHandling(page, selector);
      return `${prefix}Clicked ${selector}`;
    }
    case "fill": {
      const selector = selectorForAction(action, observation);
      if (!selector) return "Could not resolve fill target.";
      const field = fieldForAction(action, observation);
      if (field?.type === "file" || /\.(pdf|docx?|rtf|odt)$/i.test(action.value.trim())) {
        return uploadFileToField({ page, selector, request });
      }
      if (field?.type === "select") {
        return selectDropdownOption({ page, selector, field, value: action.value });
      }
      const value = normalizeFillValue(field, action.value);
      await page.locator(selector).first().fill(value, { timeout: 10_000 }).catch(async (error) => {
        if (field?.type !== "date") throw error;
        await page.locator(selector).first().evaluate((element, nextValue) => {
          const input = element as HTMLInputElement;
          input.value = nextValue;
          input.dispatchEvent(new Event("input", { bubbles: true }));
          input.dispatchEvent(new Event("change", { bubbles: true }));
        }, value);
      });
      return `Filled ${selector}`;
    }
    case "select": {
      const selector = selectorForAction(action, observation);
      if (!selector) return "Could not resolve select target.";
      const field = fieldForAction(action, observation);
      const locator = page.locator(selector).first();
      if (field?.type === "file") {
        return uploadFileToField({ page, selector, request });
      }
      if (field?.type === "radio" || field?.type === "checkbox") {
        if (field.type === "checkbox") {
          await locator.setChecked(positiveSelection(action.value), { timeout: 10_000 });
          return `${positiveSelection(action.value) ? "Checked" : "Unchecked"} ${selector}`;
        }
        await clearCookiesBeforeAction(page);
        await locator.check({ timeout: 10_000 }).catch(async () => {
          await clickWithCookieHandling(page, selector);
        });
        return `Selected radio ${selector}`;
      }
      return selectDropdownOption({ page, selector, field, value: action.value });
    }
    case "check": {
      const selector = selectorForAction(action, observation);
      if (!selector) return "Could not resolve checkbox target.";
      const field = fieldForAction(action, observation);
      if (field?.type === "file") {
        return uploadFileToField({ page, selector, request });
      }
      await page.locator(selector).first().setChecked(action.checked, { timeout: 10_000 });
      return `${action.checked ? "Checked" : "Unchecked"} ${selector}`;
    }
    case "upload_file": {
      const selector = selectorForAction(action, observation);
      if (!selector) return "Could not resolve upload target.";
      return uploadFileToField({ page, selector, request, fileKind: action.fileKind });
    }
    case "wait":
      await page.waitForTimeout(action.ms);
      return `Waited ${action.ms}ms`;
    case "scroll":
      await page.mouse.wheel(0, action.direction === "down" ? action.amount ?? 700 : -(action.amount ?? 700));
      return `Scrolled ${action.direction}`;
    case "observe":
      return "Observed page.";
    case "ready_for_review":
      return "Ready for review.";
    case "finish":
      return `Finished with ${action.result}`;
    case "fail":
      return `Failed with ${action.code}: ${action.message}`;
    case "switch_tab":
    case "close_tab":
      return "Tab actions are not implemented in v1.";
    default:
      return "Unsupported action.";
  }
}
