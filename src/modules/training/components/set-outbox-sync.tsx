import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore } from "react";
import { flushSetOutbox } from "../queries";
import { pendingSets, subscribePendingSets } from "../set-outbox";

/** How often what is waiting is tried again while the app is open. */
const RETRY_MS = 15_000;

/**
 * Sends what waits in the set outbox when the app starts, when the connection returns,
 * when the app comes back into view, and every 15 s while something waits: with one bar
 * in the gym the phone still says it is online, so neither of the others comes. A set
 * that saves sends the rest too (useLogSet), and finishing sends them first
 * (useFinishWorkout). Renders nothing.
 */
export function SetOutboxSync() {
  const client = useQueryClient();
  const waiting = useSyncExternalStore(subscribePendingSets, () => pendingSets().length > 0);

  useEffect(() => {
    const flush = () => void flushSetOutbox(client);
    const onVisible = () => document.visibilityState === "visible" && flush();

    flush();
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.removeEventListener("online", flush);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [client]);

  useEffect(() => {
    if (!waiting) {
      return;
    }

    const timer = window.setInterval(() => void flushSetOutbox(client), RETRY_MS);
    return () => window.clearInterval(timer);
  }, [client, waiting]);

  return null;
}
