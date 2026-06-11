// src/lib/apply/form-fill.ts
// Fills the application form via Stagehand v3 act() which takes a plain string.

import type { Stagehand } from "@browserbasehq/stagehand";
import { promises as fs } from "fs";
import path from "path";
import type { CandidatePayload } from "./candidate-payload";
import { buildFormFillInstruction } from "./candidate-payload";
import type { ExtractedField } from "./form-extraction";

export type FormFillResult = {
  filledLabels: Set<string>;
  filledValues: Map<string, string>;
  warnings: string[];
};

export type CVUploadResult = {
  uploaded: boolean;
  fileName?: string;
  warnings: string[];
};

export async function fillForm(
  stagehand: Stagehand,
  payload: CandidatePayload,
  fields: ExtractedField[],
  screeningAnswers: Record<string, string> = {},
  unknownRequiredFields: string[] = []
): Promise<FormFillResult> {
  const warnings: string[] = [];

  // Warn about required fields that cannot be auto-filled
  for (const field of unknownRequiredFields) {
    warnings.push(
      `Required field "${field}" could not be filled automatically. Please fill it manually.`
    );
  }

  const instruction = buildFormFillInstruction(payload, screeningAnswers);
  const filledLabels = new Set<string>();
  const filledValues = new Map<string, string>();
  const fillableFields = fields.filter(
    (field) =>
      field.type !== "file" &&
      !unknownRequiredFields.includes(field.label)
  );

  if (fillableFields.length === 0) {
    return { filledLabels, filledValues, warnings };
  }

  const fillPlan = fillableFields
    .map((field) => ({
      label: field.label,
      type: field.type,
      required: field.required,
      value: valueForField(field, payload, screeningAnswers),
    }))
    .filter((item) => item.value);

  const directResults = await fillFieldsInPage(stagehand, fillPlan);

  for (const result of directResults) {
    if (result.controlIndex !== null && await fillMappedControl(stagehand, result)) {
      await stagehand.context.pages()[0].waitForTimeout(250);
      result.actualValue = await readMappedControlValue(stagehand, result);
    }

    if (result.filled && isMeaningfulFieldValue(result.actualValue, result.type)) {
      filledLabels.add(result.label);
      filledValues.set(result.label, result.actualValue);
    }
  }

  for (const field of fillableFields) {
    if (filledLabels.has(field.label)) continue;
    const value = valueForField(field, payload, screeningAnswers);
    if (!value) continue;

    if (shouldUseStagehandFallback(field)) {
      await fillFieldWithStagehand(stagehand, field, value, instruction).catch(() => null);
    }

    const verifiedValue = await readFieldValue(stagehand, field);
    if (isMeaningfulFieldValue(verifiedValue, field.type)) {
      filledLabels.add(field.label);
      filledValues.set(field.label, verifiedValue);
    } else if (field.required) {
      warnings.push(`Required field "${field.label}" could not be verified after filling.`);
    }
  }

  return { filledLabels, filledValues, warnings };
}

type FillPlanItem = {
  label: string;
  type: ExtractedField["type"];
  required: boolean;
  value: string;
};

type FillPageResult = {
  label: string;
  type: ExtractedField["type"];
  controlIndex: number | null;
  filled: boolean;
  actualValue: string;
  value: string;
  optionValue?: string;
  reason?: string;
};

const FILLABLE_CONTROL_SELECTOR =
  "input:not([type='hidden']):not([type='file']):not([type='submit']):not([type='button']), textarea, select";

async function fillFieldsInPage(
  stagehand: Stagehand,
  plan: FillPlanItem[]
): Promise<FillPageResult[]> {
  if (plan.length === 0) return [];

  const expression = `(() => {
    const plan = ${JSON.stringify(plan)};
    const normalize = (value) => String(value || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\\u0300-\\u036f]/g, "")
      .replace(/\\s+/g, " ")
      .trim();
    const includesAny = (value, words) => words.some((word) => normalize(value).includes(normalize(word)));
    const controls = Array.from(document.querySelectorAll(${JSON.stringify(FILLABLE_CONTROL_SELECTOR)}))
      .filter((control) => {
        const input = control;
        return !input.disabled;
      });
    const labelFor = (control) => {
      const id = control.id;
      const labels = [];
      if (control.labels) labels.push(...Array.from(control.labels).map((label) => label.innerText));
      if (id) labels.push(...Array.from(document.querySelectorAll(\`label[for="\${CSS.escape(id)}"]\`)).map((label) => label.innerText));
      const parentLabel = control.closest("label");
      if (parentLabel) labels.push(parentLabel.innerText);
      const wrapper = control.closest("div, fieldset, section, form");
      if (wrapper) {
        const localLabels = Array.from(wrapper.querySelectorAll("label")).slice(0, 3).map((label) => label.innerText);
        labels.push(...localLabels);
      }
      return labels.filter(Boolean).join(" ");
    };
    const descriptorFor = (control, index) => {
      const input = control;
      return {
        control,
        index,
        tag: normalize(input.tagName),
        type: normalize(input.getAttribute("type")),
        name: normalize(input.getAttribute("name")),
        id: normalize(input.id),
        autocomplete: normalize(input.getAttribute("autocomplete")),
        placeholder: normalize(input.getAttribute("placeholder")),
        aria: normalize(input.getAttribute("aria-label")),
        label: normalize(labelFor(input)),
        value: "value" in input ? String(input.value || "") : "",
      };
    };
    const descriptors = controls.map(descriptorFor);
    const used = new Set();
    const score = (field, descriptor) => {
      const label = normalize(field.label);
      const text = [descriptor.label, descriptor.placeholder, descriptor.aria, descriptor.name, descriptor.id, descriptor.autocomplete].join(" ");
      let points = 0;

      if (includesAny(label, ["vorname", "first name", "given name"])) {
        if (includesAny(text, ["vorname", "first", "given-name", "given name"])) points += 100;
        if (includesAny(text, ["name"]) && !includesAny(text, ["nachname", "last", "family"])) points += 20;
        if (descriptor.autocomplete.includes("given-name")) points += 120;
      } else if (includesAny(label, ["nachname", "last name", "surname", "family name"])) {
        if (includesAny(text, ["nachname", "last", "surname", "family-name", "family name"])) points += 120;
        if (descriptor.autocomplete.includes("family-name")) points += 140;
      } else if (includesAny(label, ["e-mail", "email", "mail"])) {
        if (descriptor.type === "email") points += 140;
        if (includesAny(text, ["email", "e-mail", "mail"])) points += 100;
      } else if (includesAny(label, ["telefon", "phone", "mobile", "handy"])) {
        if (descriptor.type === "tel") points += 140;
        if (includesAny(text, ["telefon", "phone", "mobile", "handy", "tel"])) points += 100;
      } else if (includesAny(label, ["arbeitsberechtigung", "work authorization", "right to work"])) {
        if (descriptor.tag === "select") points += 80;
        if (includesAny(text, ["arbeitsberechtigung", "work authorization", "right to work"])) points += 120;
      } else if (includesAny(label, ["aktueller wohnsitz", "current residence", "location"])) {
        if (includesAny(text, ["aktueller wohnsitz", "wohnsitz", "current residence", "location"])) points += 120;
      } else if (includesAny(label, ["gehaltsvorstellung", "salary expectation", "expected salary"])) {
        if (includesAny(text, ["gehaltsvorstellung", "salary", "expected salary"])) points += 120;
      } else if (descriptor.label.includes(label) || descriptor.placeholder.includes(label) || descriptor.aria.includes(label)) {
        points += 100;
      }

      if (field.type === "select" && descriptor.tag === "select") points += 20;
      if (field.type !== "select" && descriptor.tag !== "select") points += 10;
      return points;
    };
    const isPlaceholderOption = (option) => {
      const text = [option.value, option.textContent].join(" ");
      return includesAny(text, ["bitte", "select", "choose", "auswahlen", "auswaehlen", "please select"]);
    };
    const isAuthorizedWorkAnswer = (field, value) => {
      const label = normalize(field.label);
      const normalizedValue = normalize(value);
      if (!includesAny(label, ["arbeitsberechtigung", "work authorization", "right to work"])) return null;
      if (includesAny(normalizedValue, [
        "eu citizen",
        "eu blue card",
        "blue card",
        "blaue karte",
        "bluecard",
        "eu-blue-card",
        "eu burger",
        "eu buerger",
        "work permit",
        "right to work",
        "authorized",
        "authorised",
        "yes",
        "ja",
        "no sponsorship",
        "does not require sponsorship"
      ])) return true;
      if (includesAny(normalizedValue, [
        "no",
        "nein",
        "not authorized",
        "not authorised",
        "requires sponsorship",
        "visa required"
      ])) return false;
      return null;
    };
    const optionValueFor = (control, value, field) => {
      if (!(control instanceof HTMLSelectElement)) return undefined;
      const normalizedValue = normalize(value);
      const options = Array.from(control.options).filter((item) => !isPlaceholderOption(item));
      const authorizationAnswer = isAuthorizedWorkAnswer(field, value);
      if (authorizationAnswer !== null) {
        const positiveWords = ["ja", "yes", "true", "berechtigt", "berechtigung vorhanden", "erlaubt", "vorhanden", "ich verfuge", "ich verfuege", "i have"];
        const negativeWords = ["nein", "no", "false", "nicht", "keine"];
        const option = options.find((item) =>
          authorizationAnswer
            ? includesAny([item.value, item.textContent].join(" "), positiveWords) &&
              !includesAny([item.value, item.textContent].join(" "), negativeWords)
            : includesAny([item.value, item.textContent].join(" "), negativeWords)
        );
        if (option) return option.value;
        if (authorizationAnswer && options.length === 1) return options[0].value;
      }
      const option = options.find((item) =>
        normalize(item.value) === normalizedValue ||
        normalize(item.textContent).includes(normalizedValue) ||
        normalizedValue.includes(normalize(item.textContent))
      );
      return option?.value;
    };
    const currentValueFor = (control) => {
      if (control instanceof HTMLSelectElement) {
        return control.selectedOptions[0]?.textContent || control.value || "";
      }
      return "value" in control ? String(control.value || "") : "";
    };
    const results = [];

    for (const field of plan) {
      const ranked = descriptors
        .filter((descriptor) => !used.has(descriptor.index))
        .map((descriptor) => ({ descriptor, points: score(field, descriptor) }))
        .filter((item) => item.points >= 80)
        .sort((a, b) => b.points - a.points || a.descriptor.index - b.descriptor.index);
      const best = ranked[0];
      if (!best) {
        results.push({ label: field.label, type: field.type, controlIndex: null, filled: false, actualValue: "", value: field.value, reason: "no matching control" });
        continue;
      }
      const optionValue = optionValueFor(best.descriptor.control, field.value, field);
      const canFill = !(best.descriptor.control instanceof HTMLSelectElement) || optionValue !== undefined;
      if (canFill) used.add(best.descriptor.index);
      results.push({
        label: field.label,
        type: field.type,
        controlIndex: best.descriptor.index,
        filled: false,
        actualValue: currentValueFor(best.descriptor.control),
        value: field.value,
        optionValue,
        reason: canFill ? undefined : "could not map select option",
      });
    }

    return results;
  })()`;

  try {
    const response = await stagehand.context.pages()[0].sendCDP<{ result?: { value?: FillPageResult[] } }>(
      "Runtime.evaluate",
      {
        expression,
        returnByValue: true,
        awaitPromise: true,
      }
    );
    return Array.isArray(response.result?.value) ? response.result.value : [];
  } catch (error) {
    console.error("[form-fill] Direct DOM fill failed:", error);
    return [];
  }
}

async function fillMappedControl(
  stagehand: Stagehand,
  result: FillPageResult
): Promise<boolean> {
  if (result.controlIndex === null) return false;

  const locator = stagehand.context.pages()[0]
    .locator(FILLABLE_CONTROL_SELECTOR)
    .nth(result.controlIndex);

  try {
    if (result.type === "select") {
      if (!result.optionValue) return false;
      await locator.selectOption(result.optionValue);
    } else {
      await locator.fill(result.value);
    }
    result.filled = true;
    return true;
  } catch (error) {
    console.error("[form-fill] Mapped locator fill failed:", result.label, error);
    return false;
  }
}

async function readMappedControlValue(
  stagehand: Stagehand,
  result: FillPageResult
): Promise<string> {
  if (result.controlIndex === null) return "";

  const locator = stagehand.context.pages()[0]
    .locator(FILLABLE_CONTROL_SELECTOR)
    .nth(result.controlIndex);

  try {
    const value = await locator.inputValue();
    return value.trim();
  } catch {
    return "";
  }
}

function valueForField(
  field: ExtractedField,
  payload: CandidatePayload,
  screeningAnswers: Record<string, string>
): string {
  const label = normalizeLabel(field.label);
  const screeningAnswer = Object.entries(screeningAnswers).find(([question]) =>
    normalizeLabel(question).includes(label) ||
    label.includes(normalizeLabel(question)) ||
    similarityTokenOverlap(label, normalizeLabel(question)) >= 0.6
  )?.[1];
  if (screeningAnswer) return screeningAnswer;

  if (includesAny(label, ["vorname", "first name", "given name"])) return payload.firstName;
  if (includesAny(label, ["nachname", "last name", "surname", "family name"])) return payload.lastName;
  if (includesAny(label, ["e-mail", "email", "mail"])) return payload.email;
  if (includesAny(label, ["telefon", "phone", "mobile", "handy"])) return payload.phone;
  if (includesAny(label, ["verfugbar ab", "verfügbar ab", "available from"])) {
    return payload.availableFrom || payload.noticePeriod;
  }
  if (includesAny(label, ["aktueller wohnsitz", "current residence", "city", "location"])) {
    return [payload.city, payload.country].filter(Boolean).join(", ");
  }
  if (includesAny(label, ["gehaltsvorstellung", "salary expectation", "expected salary"])) {
    return formatSalaryExpectation(payload);
  }
  if (includesAny(label, ["arbeitsberechtigung", "work authorization", "right to work"])) {
    return payload.workPermit || (payload.requiresSponsorship ? "No" : "Yes");
  }
  if (includesAny(label, ["linkedin"])) return payload.linkedinUrl;
  if (includesAny(label, ["xing"])) return payload.xingUrl;
  if (includesAny(label, ["github"])) return payload.githubUrl;
  if (includesAny(label, ["portfolio", "website"])) return payload.portfolioUrl;
  if (includesAny(label, ["motivation", "cover letter", "anschreiben"])) return payload.motivationSummary;

  return "";
}

function shouldUseStagehandFallback(field: ExtractedField): boolean {
  const label = normalizeLabel(field.label);
  return !includesAny(label, [
    "vorname",
    "first name",
    "given name",
    "nachname",
    "last name",
    "surname",
    "family name",
    "e-mail",
    "email",
    "mail",
    "telefon",
    "phone",
    "mobile",
    "handy",
    "aktueller wohnsitz",
    "current residence",
    "city",
    "location",
    "gehaltsvorstellung",
    "salary expectation",
    "expected salary",
    "arbeitsberechtigung",
    "work authorization",
    "right to work",
  ]);
}

async function fillFieldWithStagehand(
  stagehand: Stagehand,
  field: ExtractedField,
  value: string,
  instruction: string
): Promise<void> {
  await stagehand.act(
    `Fill only the field labeled "${field.label}" with "${value}". ` +
      "Do not fill any other field and do not submit the form.\n\n" +
      "Candidate context:\n" +
      instruction
  );
}

async function readFieldValue(
  stagehand: Stagehand,
  field: ExtractedField
): Promise<string> {
  for (const selector of selectorsForField(field)) {
    const locator = stagehand.context.pages()[0].locator(selector).first();
    try {
      if ((await locator.count()) === 0) continue;
      const value = await locator.inputValue();
      if (value.trim()) return value.trim();
    } catch {
      // Try the next selector strategy.
    }
  }
  return "";
}

function selectorsForField(field: ExtractedField): string[] {
  const label = field.label;
  const lower = normalizeLabel(label);
  const lowerQuoted = xpathLiteral(lower);
  const controlPredicate =
    field.type === "select" ? "self::select" : "self::input or self::textarea";
  const translatedText = "translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ', 'abcdefghijklmnopqrstuvwxyzäöü')";
  const translatedPlaceholder = "translate(@placeholder, 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ', 'abcdefghijklmnopqrstuvwxyzäöü')";
  const translatedAriaLabel = "translate(@aria-label, 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ', 'abcdefghijklmnopqrstuvwxyzäöü')";
  const selectors = [
    `xpath=//label[contains(${translatedText}, ${lowerQuoted})]/following::*[${controlPredicate}][not(@type='hidden')][1]`,
    `xpath=//*[not(*) and contains(${translatedText}, ${lowerQuoted})]/following::*[${controlPredicate}][not(@type='hidden')][1]`,
    `xpath=//*[self::input or self::textarea or self::select][contains(${translatedPlaceholder}, ${lowerQuoted})]`,
    `xpath=//*[self::input or self::textarea or self::select][contains(${translatedAriaLabel}, ${lowerQuoted})]`,
  ];

  if (includesAny(lower, ["vorname", "first name", "given name"])) {
    selectors.unshift(
      "xpath=//input[contains(translate(@placeholder, 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ', 'abcdefghijklmnopqrstuvwxyzäöü'), 'vorname')]",
      "xpath=//label[contains(normalize-space(.), 'Name')]/following::input[not(@type='hidden')][1]",
      "xpath=//input[contains(translate(@name, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'first')]",
      "xpath=//input[contains(@autocomplete, 'given-name')]"
    );
  }
  if (includesAny(lower, ["nachname", "last name", "surname", "family name"])) {
    selectors.unshift(
      "xpath=//input[contains(translate(@placeholder, 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ', 'abcdefghijklmnopqrstuvwxyzäöü'), 'nachname')]",
      "xpath=//label[contains(normalize-space(.), 'Name')]/following::input[not(@type='hidden')][2]",
      "xpath=//input[contains(translate(@name, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'last')]",
      "xpath=//input[contains(@autocomplete, 'family-name')]"
    );
  }
  if (includesAny(lower, ["e-mail", "email", "mail"])) {
    selectors.unshift(
      "xpath=//input[@type='email']",
      "xpath=//input[contains(translate(@name, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'email')]",
      "xpath=//input[contains(@autocomplete, 'email')]"
    );
  }
  if (includesAny(lower, ["telefon", "phone", "mobile", "handy"])) {
    selectors.unshift(
      "xpath=//input[@type='tel']",
      "xpath=//*[not(*) and contains(translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ', 'abcdefghijklmnopqrstuvwxyzäöü'), 'telefon')]/following::input[not(@type='hidden')][1]",
      "xpath=//input[contains(translate(@name, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'phone')]",
      "xpath=//input[contains(translate(@name, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'tel')]",
      "xpath=//input[contains(@autocomplete, 'tel')]"
    );
  }

  return selectors;
}

function formatSalaryExpectation(payload: CandidatePayload): string {
  if (!payload.salaryExpectationMin && !payload.salaryExpectationMax) return "";
  const currency = payload.salaryExpectationCurrency || "EUR";
  if (payload.salaryExpectationMin && payload.salaryExpectationMax) {
    return `${payload.salaryExpectationMin} - ${payload.salaryExpectationMax} ${currency}`;
  }
  return `${payload.salaryExpectationMin || payload.salaryExpectationMax} ${currency}`;
}

function isMeaningfulFieldValue(value: string, type: ExtractedField["type"]): boolean {
  const cleanValue = value.trim();
  if (!cleanValue) return false;
  if (type === "select" && /bitte auswahlen|bitte auswählen|select|choose/i.test(cleanValue)) {
    return false;
  }
  return true;
}

function normalizeLabel(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function includesAny(value: string, needles: string[]): boolean {
  return needles.some((needle) => value.includes(normalizeLabel(needle)));
}

function similarityTokenOverlap(a: string, b: string): number {
  const aTokens = new Set(a.split(/\W+/).filter((token) => token.length > 2));
  const bTokens = b.split(/\W+/).filter((token) => token.length > 2);
  if (aTokens.size === 0 || bTokens.length === 0) return 0;
  const matches = bTokens.filter((token) => aTokens.has(token)).length;
  return matches / Math.max(aTokens.size, bTokens.length);
}

function xpathLiteral(value: string): string {
  if (!value.includes("'")) return `'${value}'`;
  if (!value.includes('"')) return `"${value}"`;
  return `concat(${value.split("'").map((part) => `'${part}'`).join(", \"'\", ")})`;
}

export async function uploadCV(
  stagehand: Stagehand,
  cvFilePath: string
): Promise<CVUploadResult> {
  if (!cvFilePath) {
    return { uploaded: false, warnings: ["No exported tailored CV file was found to upload."] };
  }

  try {
    const absolutePath = path.resolve(cvFilePath);
    const stat = await fs.stat(absolutePath);
    if (!stat.isFile()) {
      return { uploaded: false, warnings: ["The exported tailored CV path is not a file."] };
    }

    const page = stagehand.context.pages()[0];
    const fileInputs = page.locator('input[type="file"]');
    await fileInputs.first().setInputFiles(absolutePath);
    return { uploaded: true, fileName: path.basename(absolutePath), warnings: [] };
  } catch (err) {
    console.error("[form-fill] CV upload failed:", err);
    return { uploaded: false, warnings: ["The tailored CV could not be uploaded automatically."] };
  }
}
