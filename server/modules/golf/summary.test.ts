import { describe, expect, test } from "vite-plus/test";
import { describeGolf } from "./summary.js";

const measurements = {
  spineAtAddress: 40,
  spineAtImpact: 39,
  earlyExtension: 2,
  headToTop: 3,
  headToImpact: 6,
  handsOutside: 12,
};

describe("describeGolf", () => {
  test("nothing yet says so", () => {
    expect(describeGolf(undefined, undefined)).toBe("No golf profile or swings yet.");
  });

  test("the profile, the latest swing's signs and the coach's summary", () => {
    expect(
      describeGolf(
        { handicap: 15, mainFault: "slice" },
        {
          recordedOn: "2026-10-19",
          club: "7-iron",
          measurements,
          coaching: {
            summary: "Good posture; the hands come over the top.",
            points: [],
            drills: [],
          },
        },
      ),
    ).toBe(
      [
        "Handicap 15, main fault: Slice.",
        "Latest swing analysed 2026-10-19 (7-iron): over the top.",
        "The swing coach said: Good posture; the hands come over the top.",
      ].join("\n"),
    );
  });

  test("a clean swing says nothing is past a line", () => {
    expect(
      describeGolf(undefined, {
        recordedOn: "2026-10-19",
        club: null,
        measurements: { ...measurements, handsOutside: 3 },
        coaching: null,
      }),
    ).toContain("nothing past a coach's line");
  });
});
