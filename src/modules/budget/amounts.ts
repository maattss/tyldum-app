import { useSyncExternalStore } from "react";
import { formatCompact, formatKr, type Ore } from "./domain/money";

/**
 * Whether amounts show, shared by every budget view and the home page.
 *
 * Hidden until tapped, since the phone is often out where others can see the screen; once
 * shown, they stay shown for the rest of the visit (sessionStorage), so moving between
 * pages does not hide them again. Storage can be unavailable, and then it lasts until a
 * reload.
 */
const STORAGE_KEY = "tyldum-amounts-shown";
const listeners = new Set<() => void>();
let shown = readStored();

function readStored(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function setShown(next: boolean) {
  shown = next;

  try {
    if (next) {
      sessionStorage.setItem(STORAGE_KEY, "1");
    } else {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Kept in memory only.
  }

  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => listeners.delete(listener);
}

/** What stands in for an amount while amounts are hidden. */
export const HIDDEN_AMOUNT = "•• ••• kr";

/** The same without "kr", for a field that draws its own suffix. */
export const HIDDEN_NUMBER = "•• •••";

/** Formatters that respect the eye: whole kroner, and the compact form for chart axes. */
export function useAmounts() {
  const visible = useSyncExternalStore(subscribe, () => shown);

  return {
    visible,
    toggle: () => setShown(!visible),
    kr: (ore: Ore) => (visible ? formatKr(ore) : HIDDEN_AMOUNT),
    compact: (ore: Ore) => (visible ? formatCompact(ore) : ""),
  };
}

/** The eye's label, wherever it is drawn. */
export const amountsMessages = {
  en: { show: "Show amounts", hide: "Hide amounts" },
  no: { show: "Vis beløpene", hide: "Skjul beløpene" },
};
