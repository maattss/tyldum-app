import { useState } from "react";
import { useSession } from "./auth-client";

/** What the shell needs of the signed-in user to draw itself. */
export type HintedUser = { id: string; name: string; email: string };

const KEY = "tyldum-session";

/**
 * The user from the last confirmed session, if the stored value looks like one. Anything
 * else (nothing stored, old or hand-edited JSON) is no hint at all.
 */
export function parseSessionHint(stored: string | null): HintedUser | null {
  try {
    const value: unknown = stored === null ? null : JSON.parse(stored);

    if (typeof value !== "object" || value === null) {
      return null;
    }

    const { id, name, email } = value as Record<string, unknown>;

    return typeof id === "string" && typeof name === "string" && typeof email === "string"
      ? { id, name, email }
      : null;
  } catch {
    return null;
  }
}

function readSessionHint(): HintedUser | null {
  try {
    return parseSessionHint(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

/**
 * Keep the hint in step with the session: the user once it is confirmed, nothing once it
 * is known there is none (signed out, or the session ended).
 */
export function rememberSession(user: HintedUser | null) {
  try {
    if (user) {
      localStorage.setItem(
        KEY,
        JSON.stringify({ id: user.id, name: user.name, email: user.email }),
      );
    } else {
      localStorage.removeItem(KEY);
    }
  } catch {
    // Private mode or storage switched off: the next start just waits for the session.
  }
}

/**
 * The signed-in user, without waiting for the session check on start-up.
 *
 * The session is asked for on every start, and the shell used to wait for that answer
 * before drawing a page, so a page's own requests started only after it: one round trip
 * (and on a cold function, a slow one) before anything else could load. While that first
 * check is pending, the user from the last confirmed session stands in, so the page draws
 * and fetches its data at once, alongside the check.
 *
 * This is no more than a guess about who will be signed in: it never grants access, since
 * the API checks the session cookie on every request. If the check finds no session, the
 * hint is dropped (see rememberSession) and the layout sends the visitor to sign-in as before.
 * A check that fails is not an answer: the hint stays (see signedInUser).
 */
export function useSignedInUser(): { user: HintedUser | null; isPending: boolean } {
  const { data, isPending, error } = useSession();
  // Read once: rememberSession keeps storage up to date from here on.
  const [hint] = useState(readSessionHint);

  return signedInUser({ user: data?.user ?? null, isPending, failed: error !== null }, hint);
}

/**
 * Who the shell draws for. A check that failed (no connection, the service worker having
 * started the app offline) says nothing about the session, so the hint stands in as it
 * does while the check is pending; the API still refuses anything without the cookie.
 */
export function signedInUser(
  check: { user: HintedUser | null; isPending: boolean; failed: boolean },
  hint: HintedUser | null,
): { user: HintedUser | null; isPending: boolean } {
  // Optional chaining in the caller: anything but a real session counts as signed out.
  if (check.user) {
    return { user: check.user, isPending: false };
  }

  return { user: check.isPending || check.failed ? hint : null, isPending: check.isPending };
}

/**
 * Whether the cached answers belong to no one now: another user or signed out since the
 * last answer, or signed out at the first (`previous` undefined).
 */
export function shouldClearCache(previous: string | null | undefined, userId: string | null) {
  return previous === undefined ? userId === null : previous !== userId;
}
