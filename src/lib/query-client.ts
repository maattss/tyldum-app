import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { ApiError } from "./api/client";
import { authClient } from "./auth-client";
import { errorDetails, noteEvent } from "./crash-log";
import { PERSIST_MAX_AGE_MS } from "./query-persist";

/**
 * Retry a failed query only when trying again could help: a network error or a 5xx (a
 * cold start, a provider blip), at most twice. A 4xx answers the same the next time, so
 * a missing workout shows "not found" at once instead of a skeleton for seven seconds.
 */
export function shouldRetry(failures: number, error: unknown): boolean {
  return !(error instanceof ApiError && error.status < 500) && failures < 2;
}

/**
 * A 401 means the session ended (expired, or signed out on another device). Asking Better
 * Auth for the session again makes useSession see that, and the app layout then sends
 * the visitor to sign-in and back afterwards, as on any signed-out visit.
 */
function onError(error: unknown) {
  // In the crash log, so it shows what failed on the way to a crash.
  noteEvent(
    "request failed",
    error instanceof ApiError ? { status: error.status } : errorDetails(error),
  );

  if (error instanceof ApiError && error.status === 401) {
    authClient.$store.notify("$sessionSignal");
  }
}

export function createQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      // Fresh for half a minute: moving between pages does not refetch everything, and
      // every change the app makes invalidates what it touched anyway.
      // Kept as long as the copy on the phone (query-persist.ts), or an unused page's
      // answer would be dropped from it after five minutes.
      queries: { staleTime: 30_000, gcTime: PERSIST_MAX_AGE_MS, retry: shouldRetry },
    },
  });
}
