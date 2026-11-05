import { describe, expect, it } from "vite-plus/test";
import { isStaleCodeError } from "./stale-code";

describe("isStaleCodeError", () => {
  it("is a module that failed to load, in each browser's words", () => {
    for (const message of [
      "Importing a module script failed.",
      "Failed to fetch dynamically imported module: https://tyldum.app/assets/home-abc.js",
      "error loading dynamically imported module: https://tyldum.app/assets/home-abc.js",
      "Unable to preload CSS for /assets/home-abc.css",
    ]) {
      expect(isStaleCodeError(new TypeError(message))).toBe(true);
    }
  });

  it("is not any other error", () => {
    expect(isStaleCodeError(new TypeError("undefined is not an object"))).toBe(false);
    expect(isStaleCodeError(null)).toBe(false);
  });
});
