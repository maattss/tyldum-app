import { describe, expect, it } from "vite-plus/test";
import {
  angleAt,
  estimateFrameDuration,
  extendLine,
  isTooSmall,
  sharedRange,
  stepFrames,
} from "./geometry";

describe("angleAt", () => {
  it("measures a right angle", () => {
    expect(angleAt({ x: 10, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 10 })).toBe(90);
  });

  it("stays at or under 180 whichever way the arms go", () => {
    expect(angleAt({ x: 10, y: 0 }, { x: 0, y: 0 }, { x: -10, y: -1 })).toBe(174);
    expect(angleAt({ x: -10, y: -1 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(174);
  });
});

describe("extendLine", () => {
  it("stretches a diagonal to the frame's edges", () => {
    expect(extendLine({ x: 40, y: 40 }, { x: 60, y: 60 }, 100, 200)).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 100 },
    ]);
  });

  it("stretches an upright line from top to bottom", () => {
    expect(extendLine({ x: 50, y: 80 }, { x: 50, y: 20 }, 100, 200)).toEqual([
      { x: 50, y: 200 },
      { x: 50, y: 0 },
    ]);
  });

  it("has no line through one point", () => {
    expect(extendLine({ x: 5, y: 5 }, { x: 5, y: 5 }, 100, 100)).toBeNull();
  });
});

describe("isTooSmall", () => {
  it("drops a tap but keeps a drag", () => {
    const a = { x: 0, y: 0 };
    expect(isTooSmall({ id: "1", kind: "line", a, b: { x: 3, y: 0 } }, 10)).toBe(true);
    expect(isTooSmall({ id: "1", kind: "line", a, b: { x: 30, y: 0 } }, 10)).toBe(false);
    expect(isTooSmall({ id: "1", kind: "circle", center: a, radius: 4 }, 10)).toBe(true);
  });
});

describe("stepFrames", () => {
  const frame = 1 / 30;

  it("lands in the middle of the next frame", () => {
    expect(stepFrames(0, 1, frame, 2)).toBeCloseTo(1.5 * frame);
    expect(stepFrames(1.5 * frame, 1, frame, 2)).toBeCloseTo(2.5 * frame);
    expect(stepFrames(2.5 * frame, -1, frame, 2)).toBeCloseTo(1.5 * frame);
  });

  it("stays inside the video", () => {
    expect(stepFrames(0.5 * frame, -1, frame, 2)).toBe(0);
    expect(stepFrames(2, 1, frame, 2)).toBeCloseTo(2 - frame / 2);
  });
});

describe("estimateFrameDuration", () => {
  it("waits for enough frames", () => {
    expect(estimateFrameDuration([1 / 30, 1 / 30])).toBeNull();
  });

  it("takes the smallest gap, since skipped frames only make gaps longer", () => {
    expect(estimateFrameDuration([2 / 60, 1 / 60, 1 / 60, 3 / 60, 1 / 60, 0])).toBeCloseTo(1 / 60);
  });
});

describe("sharedRange", () => {
  it("covers only the time both videos have", () => {
    // A: 3 s long, impact at 2 s. B: 4 s long, impact at 1 s.
    expect(sharedRange(2, 3, 1, 4)).toEqual({ start: -1, end: 1 });
  });

  it("never ends before it starts", () => {
    const range = sharedRange(0, 0.1, 5, 6);
    expect(range.end).toBeGreaterThanOrEqual(range.start);
  });
});
