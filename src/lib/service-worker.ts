import { registerSW } from "virtual:pwa-register";
import { errorDetails, noteEvent } from "./crash-log";
import { mayReloadForNewCode, reloadForNewCode } from "./stale-code";

let newVersion = false;

/**
 * Start the service worker (Workbox, set up in vite.config.ts) in a deployed build only:
 * in development it would serve stale code over Vite's.
 *
 * The app opens from the deploy kept on the phone. A newer deploy installs behind it and
 * waits, so the open app keeps every file it was built with. At the next page change the
 * app loads that page afresh (main.tsx), and the start takes the new deploy before
 * anything draws (takeWaitingVersion): never under a finger or mid-workout, and never
 * with the open app's files taken from under it.
 */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) {
    return;
  }

  registerSW({
    onNeedRefresh() {
      newVersion = true;
    },
    onRegisteredSW(_url, registration) {
      // An app on the home screen is mostly resumed, not opened, and only opening looks
      // for a new worker; so look on every return to the app too.
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          registration?.update().catch(() => {});
        }
      });
    },
    onRegisterError(error: unknown) {
      noteEvent("service worker failed", errorDetails(error));
    },
  });
}

/** Whether a newer deploy is waiting, to be loaded at the next page change. */
export function hasNewVersion(): boolean {
  return newVersion;
}

/**
 * At the start, before anything draws: a newer deploy that is waiting takes over, and the
 * app loads again from it; the start waits meanwhile, so nothing draws. Once a minute at
 * most (as for stale code), so a worker that never takes over cannot loop.
 */
export async function takeWaitingVersion(): Promise<void> {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) {
    return;
  }

  const registration = await navigator.serviceWorker.getRegistration().catch(() => undefined);
  const waiting = registration?.waiting;

  if (!waiting || !navigator.serviceWorker.controller || !mayReloadForNewCode()) {
    return;
  }

  noteEvent("new version, taking it");
  const reload = () => reloadForNewCode();
  navigator.serviceWorker.addEventListener("controllerchange", reload, { once: true });
  // Workbox's worker skips waiting on this message (vite-plugin-pwa, "prompt").
  waiting.postMessage({ type: "SKIP_WAITING" });
  // Should it not take over, the old version draws after all, and a takeover later must
  // not reload the app then drawn (it waits for the next page change instead).
  await new Promise((resolve) => setTimeout(resolve, 3000));
  navigator.serviceWorker.removeEventListener("controllerchange", reload);
}
