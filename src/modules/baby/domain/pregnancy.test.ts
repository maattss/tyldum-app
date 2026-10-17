import { describe, expect, test } from "vite-plus/test";
import { pregnancyOn } from "./pregnancy";

describe("pregnancyOn", () => {
  test("counts back 280 days from the due date", () => {
    // 16 October 2026 against 7 June 2027: 234 days left, 46 days along.
    expect(pregnancyOn("2027-06-07", "2026-10-16")).toEqual({
      daysLeft: 234,
      weeks: 6,
      days: 4,
      pregnancyWeek: 7,
      trimester: 1,
      progress: 46 / 280,
    });
  });

  test("changes trimester at 14+0 and 28+0", () => {
    // Day 0 is 31 August 2026; 14+0 is 98 days on, 28+0 is 196.
    expect(pregnancyOn("2027-06-07", "2026-12-06")).toMatchObject({
      weeks: 13,
      days: 6,
      trimester: 1,
    });
    expect(pregnancyOn("2027-06-07", "2026-12-07")).toMatchObject({
      weeks: 14,
      days: 0,
      trimester: 2,
    });
    expect(pregnancyOn("2027-06-07", "2027-03-14")).toMatchObject({
      weeks: 27,
      days: 6,
      trimester: 2,
    });
    expect(pregnancyOn("2027-06-07", "2027-03-15")).toMatchObject({
      weeks: 28,
      days: 0,
      trimester: 3,
    });
  });

  test("is full at the due date and stays full after it", () => {
    expect(pregnancyOn("2027-06-07", "2027-06-07")).toMatchObject({
      daysLeft: 0,
      weeks: 40,
      days: 0,
      progress: 1,
    });
    expect(pregnancyOn("2027-06-07", "2027-06-10")).toMatchObject({
      daysLeft: -3,
      weeks: 40,
      days: 3,
      progress: 1,
    });
  });

  test("says nothing before the count begins", () => {
    expect(pregnancyOn("2027-06-07", "2026-08-30")).toBeNull();
    expect(pregnancyOn("2027-06-07", "2026-08-31")).toMatchObject({ weeks: 0, days: 0 });
  });
});
