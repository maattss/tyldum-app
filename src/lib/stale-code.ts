import { noteLeaving } from "./crash-log";

/**
 * A page's code that no longer exists: a deploy replaced the hashed files while the app
 * was open, so the next page it opens fails to load (seen 2026-10-24 on the iPhone,
 * "Importing a module script failed."). Loading the app again fetches the new version.
 */

const KEY = "tyldum-stale-code-reload";
/** A second failure this soon after reloading is not an old version, so stop there. */
const AGAIN_AFTER_MS = 60_000;

/** Whether an error is a page's code that failed to load, as each browser words it. */
export function isStaleCodeError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);

  return [
    "Importing a module script failed", // Safari
    "Failed to fetch dynamically imported module", // Chromium
    "error loading dynamically imported module", // Firefox
    "Unable to preload CSS", // Vite
  ].some((text) => message.includes(text));
}

/** Whether reloading may help: not already tried within the last minute. */
export function mayReloadForNewCode(now = Date.now()): boolean {
  try {
    return now - Number(sessionStorage.getItem(KEY) ?? 0) > AGAIN_AFTER_MS;
  } catch {
    return false;
  }
}

/** Load the app again, noting when, so a failure that persists shows the error screen. */
export function reloadForNewCode(): void {
  try {
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return;
  }

  noteLeaving();
  location.reload();
}
