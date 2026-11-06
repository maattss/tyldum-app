import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import type { Query } from "@tanstack/react-query";
import type { PersistQueryClientProviderProps } from "@tanstack/react-query-persist-client";
import { del, get, set } from "idb-keyval";

/**
 * The last answers kept on the phone (IndexedDB), so a page shows what it showed last
 * time at once and fetches the fresh answer behind it, also without a connection.
 * Kept for a week; signing out or another user clears them (ClearCacheOnUserChange).
 */
export const PERSIST_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * A successful answer from the API. The golf videos are the phone's own files (Blobs)
 * and already on it, so they stay out.
 */
export function shouldPersist(query: Pick<Query, "queryKey" | "state">): boolean {
  const [first, second] = query.queryKey;

  return query.state.status === "success" && !(first === "golf" && second === "videos");
}

export const persistOptions: PersistQueryClientProviderProps["persistOptions"] = {
  persister: createAsyncStoragePersister({
    storage: { getItem: get<string>, setItem: set, removeItem: del },
    key: "tyldum-queries",
  }),
  maxAge: PERSIST_MAX_AGE_MS,
  // Each deploy starts afresh: an answer shaped for the last deploy's pages could crash
  // this one's.
  buster: __BUILD_ID__,
  dehydrateOptions: { shouldDehydrateQuery: shouldPersist },
};
