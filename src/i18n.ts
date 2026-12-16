import english from "./en.json";
export type Locale = "pt-BR" | "en";
export const initialLocale: Locale =
  localStorage.locale === "pt-BR" ||
  (!localStorage.locale &&
    (localStorage.theme || navigator.language.startsWith("pt")))
    ? "pt-BR"
    : "en";
let locale = initialLocale;
export function setLocale(next: Locale) {
  locale = next;
  localStorage.locale = next;
  document.documentElement.lang = next;
}
export function t(key: string): string {
  return locale === "en" && Object.hasOwn(english, key)
    ? english[key as keyof typeof english]
    : key;
}
export function status(text: string) {
  if (locale !== "en") return text;
  const whole = t(text);
  if (whole !== text) return whole;
  for (const [key, value] of Object.entries(english)) {
    if (key.length > 14 && text.includes(key)) return text.replace(key, value);
  }
  return text;
}
