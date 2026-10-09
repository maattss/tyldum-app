import { useAuth } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

/**
 * Drop every cached response when the signed-in user changes, so nothing fetched for one
 * session is ever shown to the next.
 */
export function ClearCacheOnUserChange() {
  const { userId } = useAuth();
  const client = useQueryClient();
  const previous = useRef(userId);

  useEffect(() => {
    if (previous.current !== userId) {
      client.clear();
      previous.current = userId;
    }
  }, [client, userId]);

  return null;
}
