import { noteEvent, errorDetails } from "./crash-log";

/**
 * Start the service worker (`src/service-worker.js`, built as /sw.js) in a deployed build
 * only: in development it would serve stale code over Vite's.
 */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) {
    return;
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
