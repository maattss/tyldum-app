import { createClerkClient } from "@clerk/backend";

/**
 * Resolve the signed-in user's id from a request, or null if there is none.
 *
 * A plain function type so the app receives it as a dependency: production passes the
 * Clerk implementation below, tests pass a fake that reads a header.
 */
export type Authenticate = (request: Request) => Promise<string | null>;

/**
 * Verify the Clerk session token the SPA sends, as a cookie or a Bearer header.
 *
 * Fails closed: without CLERK_SECRET_KEY every request is unauthenticated rather than
 * trusted. That is the state of a deployment before Clerk is provisioned.
 */
export function clerkAuthenticate(env: NodeJS.ProcessEnv = process.env): Authenticate {
  const secretKey = env.CLERK_SECRET_KEY;
  const publishableKey = env.CLERK_PUBLISHABLE_KEY ?? env.VITE_CLERK_PUBLISHABLE_KEY;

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
