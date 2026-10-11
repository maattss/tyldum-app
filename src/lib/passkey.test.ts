import { describe, expect, test } from "vite-plus/test";
import { type Challenge, FRESH_FOR_MS, isFresh } from "./passkey";

const fetchedAt = 1_000_000;
const challenge: Challenge = { options: { challenge: "c" }, fetchedAt };

describe("isFresh", () => {
  test("fresh until a minute before the server's five-minute expiry", () => {
    expect(isFresh(challenge, fetchedAt)).toBe(true);
    expect(isFresh(challenge, fetchedAt + FRESH_FOR_MS - 1)).toBe(true);
    expect(isFresh(challenge, fetchedAt + FRESH_FOR_MS)).toBe(false);
    expect(FRESH_FOR_MS).toBeLessThan(5 * 60_000);
  });

  test("no challenge is never fresh", () => {
    expect(isFresh(null)).toBe(false);
  });
});
