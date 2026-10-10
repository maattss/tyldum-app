import { describe, expect, test } from "vite-plus/test";
import { formatHandicap, parseHandicap } from "./handicap";

describe("handicap", () => {
  test("is read as typed in either language, a plus handicap as negative", () => {
    expect(parseHandicap("18,4")).toBe(18.4);
    expect(parseHandicap("18.4")).toBe(18.4);
    expect(parseHandicap("+1,2")).toBe(-1.2);
    expect(parseHandicap("54")).toBe(54);
    expect(parseHandicap("")).toBeNull();
  });

  test("refuses what is not a handicap", () => {
    expect(parseHandicap("55")).toBeUndefined();
    expect(parseHandicap("+11")).toBeUndefined();
    expect(parseHandicap("18,45")).toBeUndefined();
    expect(parseHandicap("-3")).toBeUndefined();
    expect(parseHandicap("abc")).toBeUndefined();
  });

  test("is shown with one decimal and a plus sign for a plus handicap", () => {
    expect(formatHandicap(18.4, "no")).toBe("18,4");
    expect(formatHandicap(-1.2, "en")).toBe("+1.2");
    expect(formatHandicap(12, "en")).toBe("12.0");
  });
});
