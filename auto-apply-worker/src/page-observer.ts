import type { Page } from "playwright";
import type { PageObservation } from "./types.js";

const FIELD_SELECTOR =
  "input:not([type='hidden']):not([type='submit']):not([type='button']), input[type='file'], textarea, select";
const BUTTON_SELECTOR = "button, input[type='submit'], input[type='button'], a";
const OBSERVE_PAGE_SCRIPT = `({ fieldSelector, buttonSelector, phaseValue, lastResult }) => {
  const cssPath = (element) => {
    if (element.id) return "#" + CSS.escape(element.id);
    const parts = [];
    let current = element;
    while (current && current.nodeType === Node.ELEMENT_NODE && parts.length < 5) {
      const tag = current.tagName.toLowerCase();
      const parent = current.parentElement;
      if (!parent) {
        parts.unshift(tag);
        break;
      }
      const siblings = Array.from(parent.children);
      const index = siblings.filter((child) => child.tagName === current.tagName).indexOf(current) + 1;
      parts.unshift(tag + ":nth-of-type(" + index + ")");
      current = parent;
    }
    return parts.join(" > ");
  };

  const labelFor = (control) => {
    const labels = [];
    if (control.labels) labels.push(...Array.from(control.labels).map((label) => label.innerText));
    if (control.id) {
      labels.push(...Array.from(document.querySelectorAll('label[for="' + CSS.escape(control.id) + '"]')).map((label) => label.innerText));
    }
    const parentLabel = control.closest("label");
    if (parentLabel) labels.push(parentLabel.innerText);
    const placeholder = control.getAttribute("placeholder");
    if (placeholder) labels.push(placeholder);
    const aria = control.getAttribute("aria-label");
    if (aria) labels.push(aria);
    const labelledBy = control.getAttribute("aria-labelledby");
    if (labelledBy) {
      labels.push(...labelledBy.split(/\\s+/).map((id) => document.getElementById(id)?.innerText || ""));
    }
    const describedBy = control.getAttribute("aria-describedby");
    if (describedBy) {
      labels.push(...describedBy.split(/\\s+/).map((id) => document.getElementById(id)?.innerText || ""));
    }
    const fieldContainer = control.closest("fieldset, [role='group'], [data-testid*='question' i], [class*='question' i], [class*='field' i]");
    if (fieldContainer) {
      const heading = fieldContainer.querySelector("legend, h1, h2, h3, h4, label, [id*='label' i], [class*='label' i]");
      if (heading) labels.push(heading.innerText);
    }
    const labelParts = labels
      .filter(Boolean)
      .map((label) => label.replace(/\\s+/g, " ").trim())
      .filter(Boolean);
    const text = [...new Set(labelParts)].join(" ").trim();
    return text.length > 180 ? text.slice(0, 180) : text;
  };

  const inputType = (control) => {
    if (control instanceof HTMLTextAreaElement) return "textarea";
    if (control instanceof HTMLSelectElement) return "select";
    const type = (control.getAttribute("type") || "text").toLowerCase();
    if (["email", "tel", "number", "date", "checkbox", "radio", "file"].includes(type)) return type;
    return "text";
  };

  const fields = Array.from(document.querySelectorAll(fieldSelector))
    .filter((item) => item instanceof HTMLInputElement || item instanceof HTMLTextAreaElement || item instanceof HTMLSelectElement)
    .map((control, index) => {
      const required = control.required || /required|\\*/i.test(labelFor(control));
      const options = control instanceof HTMLSelectElement
        ? Array.from(control.options).map((option) => option.textContent?.trim() || option.value).filter(Boolean)
        : undefined;
      return {
        id: "field_" + index,
        label: labelFor(control),
        type: inputType(control),
        selector: cssPath(control),
        value: control instanceof HTMLInputElement && control.type === "password" ? "" : control.value,
        required,
        options,
        visible: inputType(control) === "file" || !!(control.offsetWidth || control.offsetHeight || control.getClientRects().length),
        disabled: control.disabled,
        readonly: control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement ? control.readOnly : false,
      };
    });

  const buttons = Array.from(document.querySelectorAll(buttonSelector))
    .filter((item) => item instanceof HTMLElement)
    .map((button, index) => {
      const text = (button.innerText || button.getAttribute("value") || button.getAttribute("aria-label") || "").replace(/\\s+/g, " ").trim();
      const lower = text.toLowerCase();
      let kind = "other";
      if (/apply|bewerben|bewerbung/.test(lower)) kind = "apply";
      else if (/next|continue|weiter|fortfahren/.test(lower)) kind = "next";
      else if (/submit|send|senden|abschicken/.test(lower)) kind = "submit";
      else if (/login|log in|sign in|anmelden|einloggen/.test(lower)) kind = "login";
      else if (/upload|datei|file|resume|cv|lebenslauf/.test(lower)) kind = "upload";
      return {
        id: "button_" + index,
        text,
        selector: cssPath(button),
        visible: !!(button.offsetWidth || button.offsetHeight || button.getClientRects().length),
        disabled: button.hasAttribute("disabled") || button.getAttribute("aria-disabled") === "true",
        kind,
      };
    })
    .filter((button) => button.text || button.kind !== "other")
    .slice(0, 40);

  const visibleText = (document.body?.innerText || "").replace(/\\s+/g, " ").trim().slice(0, 6000);
  const validationErrors = Array.from(document.querySelectorAll("[role='alert'], .error, .invalid, [aria-invalid='true']"))
    .map((item) => item.innerText?.replace(/\\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, 20);

  return {
    url: window.location.href,
    title: document.title,
    visibleText,
    fields,
    buttons,
    validationErrors,
    tabCount: 1,
    phase: phaseValue,
    lastActionResult: lastResult,
  };
}`;

export async function observePage(
  page: Page,
  phase: "prepare" | "submit",
  lastActionResult?: string
): Promise<PageObservation> {
  const args = {
    fieldSelector: FIELD_SELECTOR,
    buttonSelector: BUTTON_SELECTOR,
    phaseValue: phase,
    lastResult: lastActionResult,
  };
  const data = await page.evaluate(`(${OBSERVE_PAGE_SCRIPT})(${JSON.stringify(args)})`);

  return data as PageObservation;
}
