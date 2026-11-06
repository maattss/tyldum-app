import { noteEvent, errorDetails } from "./crash-log";

/**
 * Start the service worker (`src/service-worker.js`, built as /sw.js) in a deployed build
 * only: in development it would serve stale code over Vite's.
 */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) {
    return;
  }

  // A worker taking over from another is a newer deploy; the first one to install is not.
  if (navigator.serviceWorker.controller) {
    watchForNewVersion();
  } else {
    navigator.serviceWorker.addEventListener("controllerchange", watchForNewVersion, {
      once: true,
    });
  }

  window.addEventListener(
    "load",
    () => {
      navigator.serviceWorker.register("/sw.js").then(
        (registration) => {
          // An app on the home screen is mostly resumed, not opened, and only opening
          // looks for a new worker; so look on every return to the app too.
          document.addEventListener("visibilitychange", () => {
            if (document.visibilityState === "visible") {
              registration.update().catch(() => {});
            }
          });
        },
        (error: unknown) => noteEvent("service worker failed", errorDetails(error)),
      );
    },
    { once: true },
  );
}

let newVersion = false;

function watchForNewVersion() {
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    newVersion = true;
  });
}

/**
 * Whether a newer deploy has taken over since the app started. The app started from the
 * cached version at once; it moves to the new one at the next page change (main.tsx),
 * not under a finger or mid-workout.
 */
export function hasNewVersion(): boolean {
  return newVersion;
}
