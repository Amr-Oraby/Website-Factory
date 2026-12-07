export function getAlternateLocale(locale: string): "ar" | "en" {
  return locale === "ar" ? "en" : "ar";
}
