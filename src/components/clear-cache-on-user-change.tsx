import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useSession } from "@/lib/auth-client";
import { rememberSession } from "@/lib/session-hint";

/**
 * Drop every cached response when the signed-in user changes (including signing out), so
 * nothing fetched for one session is ever shown to the next.
 *
 * The first answer to the session check is not a change: pages start fetching before it
 * arrives (see useSignedInUser), and what they fetch was answered for the session cookie
 * this check is about, so clearing it would only throw away the start-up's requests.
 */
export function ClearCacheOnUserChange() {
  const { data, isPending: checking, error } = useSession();
  // A check that failed (offline) is no answer: neither a new user nor signed out.
  const isPending = checking || error !== null;
  // Optional chaining all the way: anything but a real session counts as signed out.
  const user = data?.user ?? null;
  const userId = user?.id ?? null;
  const client = useQueryClient();
  // undefined until the session check has answered once.
  const previous = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (isPending) {
      return;
    }

    if (previous.current !== undefined && previous.current !== userId) {
      client.clear();
    }

    previous.current = userId;
  }, [client, isPending, userId]);

  useEffect(() => {
    if (!isPending) {
      rememberSession(user);
    }
  }, [isPending, user]);

  return null;
}
