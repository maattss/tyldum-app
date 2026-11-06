import { describe, expect, it } from "vite-plus/test";
import { formatShownAt, oldestShownAt } from "./data-age";

const query = (dataUpdatedAt: number, observers = 1, hasData = true) =>
  ({
    state: { data: hasData ? {} : undefined, dataUpdatedAt },
    getObserversCount: () => observers,
  }) as never;

describe("oldestShownAt", () => {
  it("is the oldest answer a page shows", () => {
    expect(oldestShownAt([query(3000), query(1000), query(2000)])).toBe(1000);
  });

  it("leaves out answers no page uses, and ones without data", () => {
    expect(oldestShownAt([query(1000, 0), query(2000, 1, false), query(3000)])).toBe(3000);
  });

  it("is nothing without answers", () => {
    expect(oldestShownAt([])).toBeNull();
    expect(oldestShownAt([query(1000, 0)])).toBeNull();
  });
});

describe("formatShownAt", () => {
  const now = new Date(2026, 10, 6, 20, 0).getTime();

  it("is the time alone today", () => {
    expect(formatShownAt(new Date(2026, 10, 6, 14, 2).getTime(), "no", now)).toBe("14:02");
  });

  it("names the day before today", () => {
    const text = formatShownAt(new Date(2026, 10, 4, 9, 5).getTime(), "no", now);

    expect(text).toContain("4");
    expect(text).toContain("09:05");
  });
});
