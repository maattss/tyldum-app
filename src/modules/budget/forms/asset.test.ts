import { describe, expect, test } from "vite-plus/test";
import { readAsset } from "./asset";

describe("readAsset", () => {
  test("trims the name", () => {
    expect(readAsset({ name: "  Huset ", type: "property" })).toEqual({
      ok: true,
      input: { name: "Huset", type: "property" },
    });
  });

  test("names each missing field once", () => {
    expect(readAsset({ name: "   ", type: "" })).toEqual({
      ok: false,
      errors: { name: "Give it a name.", type: "Choose a type." },
    });
  });

  test("refuses a name longer than the column", () => {
    const result = readAsset({ name: "x".repeat(256), type: "cash" });

    expect(result.ok).toBe(false);
  });
});
