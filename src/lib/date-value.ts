import { intlLocale, type Locale } from "./i18n/locale";

/** "19. april 2031" or "oktober 2026", in the app's language; null without a value. */
export function formatDateValue(
  type: "date" | "month",
  value: string,
  locale: Locale,
): string | null {
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value);

  if (!match) {
    return null;
  }

  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day ?? 1)));

  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: "UTC",
    year: "numeric",
    month: "long",
    ...(type === "date" && { day: "numeric" }),
  }).format(date);
}
