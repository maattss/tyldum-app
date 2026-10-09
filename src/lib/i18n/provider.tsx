import { useCallback, useEffect, useState, type ReactNode } from "react";
import { type Locale, LocaleContext } from "./context";

const STORAGE_KEY = "tyldum-locale";

/** The stored choice, else Norwegian for a Norwegian browser, else English. */
function initialLocale(): Locale {
  try {
    const value = localStorage.getItem(STORAGE_KEY);

    if (value === "en" || value === "no") {
      return value;
    }
  } catch {
    // Storage can be unavailable (private mode); fall through to the browser language.
  }

  return /^(nb|nn|no)\b/i.test(navigator.language) ? "no" : "en";
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  useEffect(() => {
    document.documentElement.lang = locale === "no" ? "nb" : "en";
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Still switch for this visit.
    }

    setLocaleState(next);
  }, []);

  return <LocaleContext.Provider value={{ locale, setLocale }}>{children}</LocaleContext.Provider>;
}
