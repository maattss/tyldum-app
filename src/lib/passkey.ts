import {
  type AuthenticationResponseJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  startAuthentication,
} from "@simplewebauthn/browser";
import { authClient } from "./auth-client";

/**
 * Passkey sign-in with the challenge fetched ahead of the tap.
 *
 * Better Auth's own signIn.passkey() asks the server for a challenge only when the button
 * is tapped. After a few idle minutes that request waits for the function and Neon's
 * suspended database to wake, and Safari refuses to open the passkey dialog once too much
 * time has passed since the tap: "did not work", then fine on the second try. Fetched
 * ahead, the tap goes straight to the dialog.
 */

/** The server keeps a challenge for five minutes; one older than this gets replaced. */
export const FRESH_FOR_MS = 4 * 60_000;

export type Challenge = { options: PublicKeyCredentialRequestOptionsJSON; fetchedAt: number };

/**
 * A new challenge from the server, or null if it could not be fetched. The server keeps
 * one per browser (in a cookie), so each new one replaces the last.
 */
export async function fetchChallenge(): Promise<Challenge | null> {
  const { data } = await authClient.$fetch<PublicKeyCredentialRequestOptionsJSON>(
    "/passkey/generate-authenticate-options",
    { method: "GET", throw: false },
  );

  return data ? { options: data, fetchedAt: Date.now() } : null;
}

export function isFresh(challenge: Challenge | null, now = Date.now()): challenge is Challenge {
  return challenge !== null && now - challenge.fetchedAt < FRESH_FOR_MS;
}

/**
 * Asks the browser for a passkey answering the challenge, then the server to check it.
 * With autoFill the browser offers the passkey in the email field's suggestions instead
 * of a dialog; a later call aborts that one, which then ends as "cancelled".
 */
export async function signInWithChallenge(
  challenge: Challenge,
  { autoFill = false } = {},
): Promise<"signed-in" | "cancelled" | "failed"> {
  let answer: AuthenticationResponseJSON;

  try {
    answer = await startAuthentication({
      optionsJSON: challenge.options,
      useBrowserAutofill: autoFill,
    });
  } catch {
    return "cancelled";
  }

  const { clientExtensionResults: _, ...response } = answer;
  const { error } = await authClient.$fetch<{ session: unknown }>(
    "/passkey/verify-authentication",
    {
      method: "POST",
      body: { response },
      throw: false,
    },
  );

  if (error) {
    return "failed";
  }

  // As Better Auth's own sign-in does: useSession picks up the new session.
  authClient.$store.notify("$sessionSignal");

  return "signed-in";
}
