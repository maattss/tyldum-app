import { describe, expect, test } from "vite-plus/test";
import { ApiError } from "./api/client";
import { shouldRetry } from "./query-client";

describe("shouldRetry", () => {
  test("retries a network error or a 5xx, at most twice", () => {
    expect(shouldRetry(0, new TypeError("Failed to fetch"))).toBe(true);
    expect(shouldRetry(1, new ApiError(503))).toBe(true);
    expect(shouldRetry(2, new ApiError(502))).toBe(false);
  });

  test("never retries a 4xx: it would answer the same", () => {
    for (const status of [401, 403, 404, 409, 422]) {
      expect(shouldRetry(0, new ApiError(status)), String(status)).toBe(false);
    }
  });
});
