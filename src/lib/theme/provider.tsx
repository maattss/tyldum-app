import { useCallback, useEffect, useState, type ReactNode } from "react";
import { type Theme, ThemeContext } from "./context";

/** localStorage key, also read by the inline script in index.html. */
const STORAGE_KEY = "tyldum-theme";

function storedTheme(): Theme {
  try {
    const value = localStorage.getItem(STORAGE_KEY);

    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

/**
 * Light, dark, or follow the OS, applied as a `dark` class on <html> for Tailwind.
 *
 * index.html applies the stored choice before React loads, so this only takes over for
 * later changes, including the OS switching while the page is open.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(storedTheme);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && media.matches);
      document.documentElement.classList.toggle("dark", dark);
    };

    apply();
    media.addEventListener("change", apply);

    return () => media.removeEventListener("change", apply);
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    try {
      if (next === "system") {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, next);
      }
    } catch {
      // Storage can be unavailable (private mode); the choice then lasts for this visit.
    }

    setThemeState(next);
  }, []);

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}
