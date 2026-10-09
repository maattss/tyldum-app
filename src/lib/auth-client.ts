import { passkeyClient } from "@better-auth/passkey/client";
import { createAuthClient } from "better-auth/react";

/**
 * Better Auth's browser client. It talks to /api/auth on this same origin, and the session
 * lives in an HttpOnly cookie the browser sends with every API request automatically:
 * nothing to store, no token for scripts on the page to read.
 */
export const authClient = createAuthClient({
  plugins: [passkeyClient()],
});

export const { useSession, signOut } = authClient;
