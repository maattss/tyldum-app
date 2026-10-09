import { createContext, useContext } from "react";
import type { Locale, Localized } from "./locale";

export { intlLocale, LANGUAGE_NAMES, LOCALES } from "./locale";
export type { Locale, Localized } from "./locale";

type LocaleContextValue = { locale: Locale; setLocale: (locale: Locale) => void };

export const LocaleContext = createContext<LocaleContextValue | null>(null);

export function useLocale(): LocaleContextValue {
  const context = useContext(LocaleContext);

  if (context === null) {
    throw new Error("useLocale must be used inside LocaleProvider");
  }

  return context;
}

/**
 * This language's copy from a messages object.
 *
 * Copy lives next to the code that shows it, as `{ en, no }`, with `no` typed as
 * `typeof en` so a key missing from either language is a type error.
 */
export function useMessages<T>(messages: Localized<T>): T {
  return messages[useLocale().locale];
}
