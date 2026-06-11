// src/lib/apply/form-extraction.ts
// Extracts visible application form fields via Stagehand v3.
// extract() takes (string, zodSchema).

import { z } from "zod";
import type { Stagehand } from "@browserbasehq/stagehand";
import type { FieldEntry } from "./candidate-payload";

export type ExtractedField = {
  label: string;
  type: "text" | "select" | "checkbox" | "radio" | "file" | "textarea" | "unknown";
  required: boolean;
  currentValue?: string;
};

export type FormExtractionResult = {
  fields: ExtractedField[];
  hasFileUpload: boolean;
  hasSubmitButton: boolean;
  unknownRequiredFields: string[];
};

const formSchema = z.object({
  fields: z.array(
    z.object({
      label: z.string(),
      type: z.enum(["text", "select", "checkbox", "radio", "file", "textarea", "unknown"]),
      required: z.boolean(),
      currentValue: z.string().optional(),
    })
  ),
  hasFileUpload: z.boolean(),
  hasSubmitButton: z.boolean(),
});

export async function extractFormFields(
  stagehand: Stagehand
): Promise<FormExtractionResult> {
  const result = await stagehand.extract(
    "Extract all visible input fields in this job application form. " +
      "For each field return: label, type (text/select/checkbox/radio/file/textarea/unknown), whether it is required. " +
      "Also return hasFileUpload=true if there is a file upload field for CV/resume. " +
      "Also return hasSubmitButton=true if a submit/send application button is visible. " +
      "Do NOT include hidden fields, navigation elements, or cookie banners.",
    formSchema
  );

  // Fields that are required but cannot be safely auto-filled
  const UNFILLABLE = [
    /degree/i, /certif/i, /visa/i, /sponsor/i, /salary history/i,
    /background check/i, /criminal/i, /reference/i, /disability/i,
    /diversity/i, /eeo/i, /gender/i, /veteran/i,
  ];

  const unknownRequiredFields: string[] = result.fields
    .filter(
      (f) =>
        f.required &&
        UNFILLABLE.some((p) => p.test(f.label)) &&
        !f.currentValue
    )
    .map((f) => f.label);

  return {
    fields: result.fields ?? [],
    hasFileUpload: result.hasFileUpload ?? false,
    hasSubmitButton: result.hasSubmitButton ?? false,
    unknownRequiredFields,
  };
}

export function buildFieldSummary(
  fields: ExtractedField[],
  filledLabels: Set<string>,
  filledValues: Map<string, string>,
  warnings: string[]
): FieldEntry[] {
  return fields.map((f) => {
    if (filledLabels.has(f.label)) {
      return {
        label: f.label,
        value: filledValues.get(f.label) ?? f.currentValue ?? "(filled)",
        status: "filled",
      };
    }
    if (warnings.some((w) => w.includes(f.label))) {
      return { label: f.label, value: "(not filled)", status: "warning" };
    }
    return { label: f.label, value: f.currentValue ?? "(skipped)", status: "skipped" };
  });
}
