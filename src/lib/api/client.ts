import { useAuth } from "@clerk/react";
import { hc } from "hono/client";
import { useMemo } from "react";
import type { AppType } from "../../../server/app.js";

/**
 * A typed client for the API, derived from the server's route definitions.
 *
 * Paths, request bodies and response shapes all come from `AppType`, so renaming a route
 * or changing a body on the server is a type error here rather than a 404 at runtime.
 */
export function createApiClient(getToken: () => Promise<string | null>) {
  return hc<AppType>("/", {
    // Sent as a Bearer header rather than relying on Clerk's cookie, so the API never
    // depends on cookie behaviour that differs between Clerk development and production.
    headers: async (): Promise<Record<string, string>> => {
      const token = await getToken();

      return token === null ? {} : { Authorization: `Bearer ${token}` };
    },
  });
}

export type ApiClient = ReturnType<typeof createApiClient>;

/** The API client for the signed-in user. */
export function useApi(): ApiClient {
  const { getToken } = useAuth();

  return useMemo(() => createApiClient(() => getToken()), [getToken]);
}

/**
 * Throw on a non-2xx response, so TanStack Query treats it as an error.
 */
export async function ok<T extends Response>(response: Promise<T>): Promise<T> {
  const resolved = await response;

  if (!resolved.ok) {
    throw new ApiError(resolved.status);
  }

  return resolved;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`API request failed with ${status}`);
    this.status = status;
  }
}
