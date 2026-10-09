import { describe, expect, test } from "vite-plus/test";
import { clerkAuthenticate } from "./auth.js";

describe("clerkAuthenticate", () => {
  test("rejects every request when Clerk is not configured, rather than trusting it", async () => {
    const authenticate = clerkAuthenticate({});
    const request = new Request("https://saldo.test/api/assets", {
      headers: { Authorization: "Bearer anything" },
    });

    expect(await authenticate(request)).toBeNull();
  });
});
