import { useEffect } from "react";

/**
 * Keeps the screen on while `active`. The browser lets go of it when the app is put away,
 * so it is asked for again on the way back. Where it is not supported or is refused (low
 * power mode), the screen sleeps as usual.
 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) {
      return;
    }

    let lock: WakeLockSentinel | null = null;
    let over = false;

    async function hold() {
      if (document.visibilityState !== "visible") {
        return;
      }

      try {
        const next = await navigator.wakeLock.request("screen");

        // Left the page, or asked twice, while waiting for the answer.
        if (over || (lock !== null && !lock.released)) {
          void next.release();
        } else {
          lock = next;
        }
      } catch {
        // Refused: nothing to do.
      }
    }

    void hold();
    document.addEventListener("visibilitychange", hold);

    return () => {
      over = true;
      document.removeEventListener("visibilitychange", hold);
      void lock?.release();
    };
  }, [active]);
}
