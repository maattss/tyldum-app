import { describe, expect, it } from "vite-plus/test";
import { formatDateValue } from "./date-value";

describe("formatDateValue", () => {
  it("writes a date and a month out in the app's language", () => {
    expect(formatDateValue("date", "2027-06-12", "no")).toBe("12. juni 2027");
    expect(formatDateValue("date", "2027-06-12", "en")).toBe("12 June 2027");
    expect(formatDateValue("month", "2026-10", "no")).toBe("oktober 2026");
  });

  it("is nothing without a value", () => {
    expect(formatDateValue("date", "", "no")).toBeNull();
  });
});
