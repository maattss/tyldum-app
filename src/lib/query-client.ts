import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { ApiError } from "./api/client";
import { authClient } from "./auth-client";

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
      queries: { staleTime: 30_000, retry: shouldRetry },
    },
  });
}
