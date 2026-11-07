import { describe, expect, test } from "vite-plus/test";
import { heartRateAt } from "./heart-rate";

describe("heartRateAt", () => {
  test("none before 6 weeks", () => {
    expect(heartRateAt(5.9)).toBeNull();
  });

  test("peaks around 9–10 weeks, then slows towards term", () => {
    expect(heartRateAt(9.5)).toBe(170);
    expect(heartRateAt(14)).toBe(150);
    expect(heartRateAt(20)).toBe(140);
    expect(heartRateAt(40)).toBe(130);
    expect(heartRateAt(42)).toBe(130);
  });

  test("rounded to five, between the points", () => {
    expect(heartRateAt(6) ?? 0).toBeGreaterThan(110);
    expect((heartRateAt(7.3) ?? 0) % 5).toBe(0);
  });
});
