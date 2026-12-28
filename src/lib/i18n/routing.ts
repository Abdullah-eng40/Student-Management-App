export const locales = ["en", "ur"] as const;
export type Locale = (typeof locales)[number];

const defaultLocale: Locale = "en";
const publicSegments = new Set(["api", "_next", "icons", "pdfjs", ".well-known"]);

export function isLocale(value: string): value is Locale {
  return locales.some((locale) => locale === value);
}

export function localeRedirectPath(pathname: string): string | null {
  const segments = pathname.split("/");
  const first = segments[1];
  const last = segments.at(-1);

  if (isLocale(first) || publicSegments.has(first) || last?.includes(".")) {
    return null;
  }

  return pathname === "/" ? `/${defaultLocale}` : `/${defaultLocale}${pathname}`;
}
