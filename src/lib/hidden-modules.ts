import { useSyncExternalStore } from "react";

/**
 * Modules taken out of the menu, the tab bar and home, chosen on the account page.
 *
 * Out of focus, not gone: their pages, data and links still work, so one is back with a
 * tap. Kept on the device like the language and theme. Golf starts hidden (2026-11-06,
 * Mats: golf is not the focus now), and so does baby: it is there for when it is needed.
 */
const STORAGE_KEY = "tyldum-hidden-modules";
const DEFAULT_HIDDEN: readonly string[] = ["golf", "baby"];
const listeners = new Set<() => void>();
let hidden = readStored();

export function parseHidden(value: string | null): readonly string[] {
  if (value === null) {
    return DEFAULT_HIDDEN;
  }

  try {
    const parsed: unknown = JSON.parse(value);

    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : DEFAULT_HIDDEN;
  } catch {
    return DEFAULT_HIDDEN;
  }
}

function readStored(): readonly string[] {
  try {
    return parseHidden(localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_HIDDEN;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => listeners.delete(listener);
}

export function setModuleHidden(id: string, hide: boolean) {
  hidden = hide
    ? [...hidden.filter((each) => each !== id), id]
    : hidden.filter((each) => each !== id);

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(hidden));
  } catch {
    // Kept for this visit.
  }

  listeners.forEach((listener) => listener());
}

/** The ids of the hidden modules. */
export function useHiddenModules(): readonly string[] {
  return useSyncExternalStore(subscribe, () => hidden);
}
