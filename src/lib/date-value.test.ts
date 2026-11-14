import { describe, expect, it } from "vite-plus/test";
import { formatDateValue } from "./date-value";

describe("formatDateValue", () => {
  it("writes a date and a month out in the app's language", () => {
    expect(formatDateValue("date", "2031-04-19", "no")).toBe("19. april 2031");
    expect(formatDateValue("date", "2031-04-19", "en")).toBe("19 April 2031");
    expect(formatDateValue("month", "2026-10", "no")).toBe("oktober 2026");
  });

  it("is nothing without a value", () => {
    expect(formatDateValue("date", "", "no")).toBeNull();
  });
});
