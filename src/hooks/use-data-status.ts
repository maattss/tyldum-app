import { onlineManager, useIsFetching } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";

/** Whether the phone has a connection, as TanStack Query sees it. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    (onChange) => onlineManager.subscribe(onChange),
    () => onlineManager.isOnline(),
  );
}

/**
 * Whether answers already on screen (kept from last time, or older than half a minute)
 * are being fetched afresh, once that has taken 300 ms: the page shows what it has, and
 * the line at the top says newer is on its way. A first load has its skeletons instead.
 */
export function useRefreshing(): boolean {
  const fetching =
    useIsFetching({
      predicate: (query) => query.getObserversCount() > 0 && query.state.data !== undefined,
    }) > 0;
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!fetching) {
      return;
    }

    const timer = setTimeout(() => setSlow(true), 300);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [fetching]);

  return fetching && slow;
}
