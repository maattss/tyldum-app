import { describe, expect, test } from "vite-plus/test";
import fixture from "./fixtures/swing-down-the-line.json";
import {
  findPhases,
  fitsBetween,
  guessCameraAngle,
  measureSwing,
  type Point,
  type PoseFrame,
  smooth,
  swingSigns,
} from "./swing.js";

type Packed = Record<string, [number, number, number, number]> | null;

/**
 * Mats's swing at the range, filmed down the line at 30 fps and read by MediaPipe's full
 * pose model in Chromium; only the landmarks the analysis uses are kept.
 */
function recorded(): { aspect: number; frames: PoseFrame[] } {
  const file = fixture as unknown as {
    aspect: number;
    frames: { t: number; image: Packed; world: Packed }[];
  };
  const unpack = (packed: Packed): Point[] | null =>
    packed === null
      ? null
      : Array.from({ length: 33 }, (_, index) => {
          const [x, y, z, visibility] = packed[String(index)] ?? [0, 0, 0, 0];

          return { x, y, z, visibility };
        });

  return {
    aspect: file.aspect,
    frames: file.frames.map((frame) => ({
      t: frame.t,
      image: unpack(frame.image),
      world: unpack(frame.world),
    })),
  };
}

describe("a recorded swing", () => {
  const { aspect, frames } = recorded();

  test("is seen down the line", () => {
    expect(guessCameraAngle(frames, aspect)).toBe("down_the_line");
  });

  // Checked frame by frame against the video: still until 2.9 s, the top at 3.27 s,
  // impact in the frame from 3.567 s, the finish held from about 4.1 s.
  test("finds the four phases where the video shows them", () => {
    const phases = findPhases(frames, aspect);

    expect(phases?.address).toBeGreaterThan(2.7);
    expect(phases?.address).toBeLessThan(2.95);
    expect(phases?.top).toBeCloseTo(3.27, 1);
    expect(phases?.impact).toBeGreaterThanOrEqual(3.55);
    expect(phases?.impact).toBeLessThan(3.61);
    expect(phases?.finish).toBeGreaterThan(3.9);
    expect(phases?.finish).toBeLessThan(4.4);
  });

  test("measures what down the line can show, and only that", () => {
    const phases = findPhases(frames, aspect)!;
    const down = measureSwing(frames, phases, "down_the_line", aspect);
    const faceOn = measureSwing(frames, phases, "face_on", aspect);

    // About 40° of forward bend, kept through impact.
    expect(down.spineAtAddress).toBeGreaterThan(35);
    expect(down.spineAtAddress).toBeLessThan(45);
    expect(Math.abs(down.spineAtImpact! - down.spineAtAddress!)).toBeLessThan(3);
    // A little outside on the way down, not past the line: two readings of this video
    // gave 5.3 and 5.7 cm.
    expect(down.handsOutside).toBeGreaterThan(3);
    expect(down.handsOutside).toBeLessThan(8);
    expect(down.earlyExtension).not.toBeNull();
    expect(down.headToImpact).not.toBeNull();

    expect(faceOn.spineAtAddress).toBeNull();
    expect(faceOn.earlyExtension).toBeNull();
    expect(faceOn.handsOutside).toBeNull();
    expect(faceOn.headToImpact).toBe(down.headToImpact);
  });
});

describe("swingSigns", () => {
  const none = {
    spineAtAddress: 40,
    spineAtImpact: 39,
    earlyExtension: 2,
    headToTop: 3,
    headToImpact: 6,
    handsOutside: 2,
  };

  test("nothing past the lines, nothing to say", () => {
    expect(swingSigns(none)).toEqual([]);
  });

  test("each line crossed points to its cause in the fault finder", () => {
    expect(
      swingSigns({ ...none, handsOutside: 15, spineAtImpact: 33, headToImpact: 12 }).map((sign) => [
        sign.id,
        sign.fault,
        sign.cause,
      ]),
    ).toEqual([
      ["over_the_top", "slice", "over-the-top"],
      ["posture_lost", "contact", "posture-lost"],
      ["head_moves", "contact", "posture-lost"],
    ]);
  });

  test("Mats's recorded swing: nothing past the lines", () => {
    const { aspect, frames } = recorded();
    const phases = findPhases(frames, aspect)!;

    expect(
      swingSigns(measureSwing(frames, phases, "down_the_line", aspect)).map((sign) => sign.id),
    ).toEqual([]);
  });
});

describe("findPhases", () => {
  test("needs a body in enough frames", () => {
    const empty = Array.from({ length: 30 }, (_, index) => ({
      t: index / 30,
      image: null,
      world: null,
    }));

    expect(findPhases(empty, 0.5625)).toBeNull();
  });
});

describe("smooth", () => {
  test("averages each value with its neighbours, fewer at the ends", () => {
    expect(smooth([0, 0, 3, 0, 0], 1)).toEqual([0, 1, 1, 1, 0]);
  });
});

describe("fitsBetween", () => {
  const phases = { address: 1, top: 2, impact: 2.3, finish: 3 };

  test("a phase moves only between its neighbours", () => {
    expect(fitsBetween(phases, "impact", 2.2)).toBe(true);
    expect(fitsBetween(phases, "impact", 2)).toBe(false);
    expect(fitsBetween(phases, "top", 2.5)).toBe(false);
  });

  test("address and finish are open at the ends", () => {
    expect(fitsBetween(phases, "address", 0)).toBe(true);
    expect(fitsBetween(phases, "finish", 9)).toBe(true);
  });
});
