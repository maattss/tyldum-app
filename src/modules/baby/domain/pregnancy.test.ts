import { describe, expect, test } from "vite-plus/test";
import { pregnancyOn } from "./pregnancy";

describe("pregnancyOn", () => {
  test("counts back 280 days from the due date", () => {
    // 23 August 2030 against 14 April 2031: 234 days left, 46 days along.
    expect(pregnancyOn("2031-04-14", "2030-08-23")).toEqual({
      daysLeft: 234,
      weeks: 6,
      days: 4,
      pregnancyWeek: 7,
      trimester: 1,
      progress: 46 / 280,
    });
  });

  test("changes trimester at 14+0 and 28+0", () => {
    // Day 0 is 8 July 2030; 14+0 is 98 days on, 28+0 is 196.
    expect(pregnancyOn("2031-04-14", "2030-10-13")).toMatchObject({
      weeks: 13,
      days: 6,
      trimester: 1,
    });
    expect(pregnancyOn("2031-04-14", "2030-10-14")).toMatchObject({
      weeks: 14,
      days: 0,
      trimester: 2,
    });
    expect(pregnancyOn("2031-04-14", "2031-01-19")).toMatchObject({
      weeks: 27,
      days: 6,
      trimester: 2,
    });
    expect(pregnancyOn("2031-04-14", "2031-01-20")).toMatchObject({
      weeks: 28,
      days: 0,
      trimester: 3,
    });
  });

  test("is full at the due date and stays full after it", () => {
    expect(pregnancyOn("2031-04-14", "2031-04-14")).toMatchObject({
      daysLeft: 0,
      weeks: 40,
      days: 0,
      progress: 1,
    });
    expect(pregnancyOn("2031-04-14", "2031-04-17")).toMatchObject({
      daysLeft: -3,
      weeks: 40,
      days: 3,
      progress: 1,
    });
  });

  test("says nothing before the count begins", () => {
    expect(pregnancyOn("2031-04-14", "2030-07-07")).toBeNull();
    expect(pregnancyOn("2031-04-14", "2030-07-08")).toMatchObject({ weeks: 0, days: 0 });
  });
});
