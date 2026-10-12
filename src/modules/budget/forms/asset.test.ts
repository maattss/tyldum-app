import { describe, expect, test } from "vite-plus/test";
import { sharePercent } from "../domain/portfolio";
import { readAsset } from "./asset";

describe("readAsset", () => {
  test("trims the name", () => {
    expect(readAsset({ name: "  Huset ", type: "property" })).toEqual({
      ok: true,
      input: { name: "Huset", type: "property", ownershipShareBp: 10_000 },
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

  test("reads the share as a percentage, with a comma or a percent sign", () => {
    const share = (typed: string) => {
      const result = readAsset({ name: "Huset", type: "property", share: typed });

      return result.ok ? result.input.ownershipShareBp : result.errors.share;
    };

    expect(share("55")).toBe(5500);
    expect(share("33,33")).toBe(3333);
    expect(share(" 50 % ")).toBe(5000);
    expect(share("")).toBe(10_000);
    expect(share("0")).toBe("The share must be more than 0 %.");
    expect(share("120")).toBe("The share can be at most 100 %.");
    expect(share("half")).toBe("Enter a share.");
  });
});

describe("sharePercent", () => {
  test("shows basis points as the percentage typed", () => {
    expect(sharePercent(5500)).toBe("55");
    expect(sharePercent(3333)).toBe("33,33");
  });
});
