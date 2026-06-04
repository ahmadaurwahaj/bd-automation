export function text(selector: string) {
  return document.querySelector(selector)?.textContent?.trim() || null;
}

export function allText(selector: string) {
  return [...document.querySelectorAll(selector)]
    .map((el) => el.textContent?.trim())
    .filter((value): value is string => Boolean(value))
    .join(" ");
}

export function meta(name: string) {
  return (
    document.querySelector<HTMLMetaElement>(`meta[property="${name}"]`)?.content ||
    document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content ||
    null
  );
}

export function pickText(selectors: string[]) {
  for (const selector of selectors) {
    const element = document.querySelector<HTMLElement>(selector);
    const value =
      element?.textContent?.trim() ||
      element?.getAttribute("aria-label")?.trim() ||
      element?.getAttribute("title")?.trim();

    if (value) return value;
  }

  return null;
}

export function collectText(selectors: string[]) {
  return selectors
    .flatMap((selector) => [...document.querySelectorAll<HTMLElement>(selector)])
    .flatMap((element) => [
      element.textContent?.trim(),
      element.getAttribute("aria-label")?.trim(),
      element.getAttribute("title")?.trim(),
    ])
    .filter((value): value is string => Boolean(value))
    .join(" ");
}
