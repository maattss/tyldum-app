import { createClerkClient } from "@clerk/backend";
import type { Authenticate } from "./app.js";

/**
 * Verify the Clerk session token the SPA sends, as a cookie or a Bearer header.
 *
 * Fails closed: without CLERK_SECRET_KEY every request is unauthenticated rather than
 * trusted. That is the state of a deployment before Clerk is provisioned.
 */
export function clerkAuthenticate(env: NodeJS.ProcessEnv = process.env): Authenticate {
  const secretKey = env.CLERK_SECRET_KEY;
  const publishableKey = env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

  if (!secretKey || !publishableKey) {
    return async () => null;
  }

  const clerk = createClerkClient({ secretKey, publishableKey });

  // Only tokens minted for our own origins are accepted. Without this, a session token
  // obtained by any other site using the same Clerk instance would be honoured here.
  const authorizedParties = env.CLERK_AUTHORIZED_PARTIES?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return async (request) => {
    const state = await clerk.authenticateRequest(request, {
      acceptsToken: "session_token",
      authorizedParties,
    });

    return state.isAuthenticated ? state.toAuth().userId : null;
  };
}
