/**
 * The React-free half of i18n: locale types and Intl helpers.
 *
 * Domain code shared with the server imports from here, never from `context.ts`, so the
 * server never pulls in React.
 */

export type Locale = "en" | "no";

export const LOCALES: readonly Locale[] = ["en", "no"];

/** Each language named in itself, so it can be found whichever one is showing. */
export const LANGUAGE_NAMES: Record<Locale, string> = { en: "English", no: "Norsk" };

/** One value per language: a module's name, or a whole page's copy. */
export type Localized<T = string> = Record<Locale, T>;

/** The BCP 47 tag for Intl formatting in this language. */
export function intlLocale(locale: Locale): string {
  return locale === "no" ? "nb-NO" : "en-GB";
}
