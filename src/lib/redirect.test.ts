import { describe, expect, test } from "vite-plus/test";
import { safeRedirect } from "./redirect";

describe("safeRedirect", () => {
  test("keeps a path on this site, with its query", () => {
    expect(safeRedirect("/month?year=2026&month=8")).toBe("/month?year=2026&month=8");
  });

  test("falls back to the dashboard when there is nothing", () => {
    expect(safeRedirect(null)).toBe("/dashboard");
    expect(safeRedirect("")).toBe("/dashboard");
  });

  test("refuses anything that leaves the site", () => {
    for (const value of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "javascript:alert(1)",
      "evil.example",
    ]) {
      expect(safeRedirect(value), value).toBe("/dashboard");
    }
  });
});
