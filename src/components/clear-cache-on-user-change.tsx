import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useSession } from "@/lib/auth-client";

/**
 * Drop every cached response when the signed-in user changes (including signing out), so
 * nothing fetched for one session is ever shown to the next.
 */
export function ClearCacheOnUserChange() {
  const { data } = useSession();
  // Optional chaining all the way: anything but a real session counts as signed out.
  const userId = data?.user?.id ?? null;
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
