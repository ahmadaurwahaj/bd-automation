import type { FieldSummary, PageObservation } from "./types.js";

const EMPTY_VALUES = new Set(["", "select", "choose", "bitte auswählen", "please select"]);

export function requiredFieldsMissing(observation: PageObservation): string[] {
  return observation.fields
    .filter((field) => field.visible && field.required && field.type !== "file")
    .filter((field) => EMPTY_VALUES.has((field.value ?? "").trim().toLowerCase()))
    .map((field) => field.label || field.id);
}

export function manualInputReasons(observation: PageObservation): string[] {
  const reasons = [
    ...observation.validationErrors,
    ...requiredFieldsMissing(observation).map((field) => `Required field needs input: ${field}`),
  ];

  const disabledForwardButton = observation.buttons.find((button) => {
    if (!button.visible || !button.disabled) return false;
    const text = button.text.toLowerCase();
    return (
      button.kind === "next" ||
      button.kind === "submit" ||
      /next|continue|weiter|fortfahren|submit|send|senden|bewerbung/.test(text)
    );
  });
  if (disabledForwardButton) {
    reasons.push(`Continue/submit button is disabled: ${disabledForwardButton.text}`);
  }

  const warningFields = buildFieldSummary(observation)
    .filter((field) => field.status === "warning")
    .map((field) => `${field.label}: ${field.value}`);
  reasons.push(...warningFields);

  return [...new Set(reasons.filter(Boolean))].slice(0, 8);
}

export function buildFieldSummary(observation: PageObservation): FieldSummary[] {
  const fieldSummary: FieldSummary[] = observation.fields
    .filter((field) => field.visible)
    .map((field) => {
      const value = field.type === "file" ? "(uploaded or pending)" : field.value ?? "";
      const empty = EMPTY_VALUES.has(value.trim().toLowerCase());
      return {
        label: field.label || field.id,
        value: empty ? "(not filled)" : value,
        status: empty && field.required ? "warning" : empty ? "skipped" : "filled",
      };
    });

  if (fieldSummary.length > 0) return fieldSummary;

  const text = observation.visibleText;
  const reviewSections = [
    "Personal information",
    "Additional information",
    "Uploaded documents",
    "Contact info",
    "Persönliche Informationen",
    "Zusätzliche Informationen",
    "Hochgeladene Dokumente",
    "Kontaktinformationen",
  ];

  return reviewSections
    .filter((section) => text.toLowerCase().includes(section.toLowerCase()))
    .map((section) => ({
      label: section,
      value: "Completed",
      status: "filled" as const,
    }));
}

export function pageStateHash(observation: PageObservation): string {
  return JSON.stringify({
    url: observation.url,
    fields: observation.fields.map((field) => [field.id, field.value]),
    errors: observation.validationErrors,
  });
}

export function isSubmitConfirmed(observation: PageObservation): boolean {
  const text = observation.visibleText.toLowerCase();
  const hasVisibleSubmitButton = observation.buttons.some((button) => {
    if (!button.visible || button.disabled) return false;
    const buttonText = button.text.toLowerCase();
    return button.kind === "submit" || /submit|send application|senden|abschicken|bewerbung senden/.test(buttonText);
  });
  if (hasVisibleSubmitButton) return false;

  return /application received|application submitted|submitted successfully|you'll receive an e-mail|you will receive an e-mail|thank you for applying|thanks for applying|bewerbung erhalten|bewerbung wurde gesendet|vielen dank für deine bewerbung|vielen dank für ihre bewerbung/.test(text);
}
