import { type ClientResponse, hc } from "hono/client";
import type { AppType } from "../../../server/app.js";

/**
 * A typed client for the API, derived from the server's route definitions.
 *
 * Paths, request bodies and response shapes all come from `AppType`, so renaming a route
 * or changing a body on the server is a type error here rather than a 404 at runtime.
 * The session cookie goes along automatically, since the API is on the same origin.
 */
export const api = hc<AppType>("/");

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

/** The body of a route's 2xx answers, without the error bodies its other answers carry. */
type SuccessBody<R> =
  R extends ClientResponse<infer Body, infer Status, string>
    ? Status extends 200 | 201
      ? Body
      : never
    : never;

/**
 * The JSON body of a successful response, typed as the 2xx answer only, so a route that
 * can also answer 404 still reads as its success shape here. Throws like `ok` otherwise.
 */
export async function okJson<R extends ClientResponse<unknown, number, string>>(
  response: Promise<R>,
): Promise<SuccessBody<R>> {
  return (await ok(response)).json() as Promise<SuccessBody<R>>;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`API request failed with ${status}`);
    this.status = status;
  }
}
