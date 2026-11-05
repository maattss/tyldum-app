import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { api, ok } from "@/lib/api/client";
import { noteEvent } from "@/lib/crash-log";
import { queryKeys } from "../queries";
import { flushPendingSets, pendingSets, refusedForGood } from "../set-outbox";

/**
 * Sends the sets logged on this phone that the server does not have yet (set-outbox.ts):
 * when the app starts, when the connection returns, and when the app comes back into
 * view. Renders nothing.
 */
export function SetOutboxSync() {
  const client = useQueryClient();

  useEffect(() => {
    let running = false;

    async function flush() {
      if (running || pendingSets().length === 0 || !navigator.onLine) {
        return;
      }

      running = true;

      try {
        const saved = await flushPendingSets(
          ({ workoutId, input }) =>
            ok(
              api.api.training.workouts[":id"].sets.$post({
                param: { id: String(workoutId) },
                json: input,
              }),
            ).then(() => undefined),
          refusedForGood,
        );

        if (saved > 0) {
          noteEvent("sets sent after reconnecting", { saved });
          void client.invalidateQueries({ queryKey: queryKeys.all });
        }
      } finally {
        running = false;
      }
    }

    const onVisible = () => document.visibilityState === "visible" && void flush();

    void flush();
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.removeEventListener("online", flush);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [client]);

  return null;
}
