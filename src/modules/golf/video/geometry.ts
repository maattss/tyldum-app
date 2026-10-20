import { intlLocale, type Locale } from "../../../lib/i18n/locale.js";

/**
 * The arithmetic behind the swing video tools: shapes drawn on a frame, stepping frame by
 * frame, and lining two swings up on a chosen moment. No React and no DOM, so it is tested
 * on its own.
 */

/** A point in the video's own pixels, so a drawing stays put whatever size it shows at. */
export type Point = { x: number; y: number };

export type Shape =
  | { id: string; kind: "line"; a: Point; b: Point }
  /** Two arms from one vertex, with the angle between them. */
  | { id: string; kind: "angle"; a: Point; vertex: Point; b: Point }
  | { id: string; kind: "circle"; center: Point; radius: number }
  /** A box around the head at address, to see it move. */
  | { id: string; kind: "box"; a: Point; b: Point }
  /** A line through two points, drawn across the whole frame: the shaft or swing plane. */
  | { id: string; kind: "plane"; a: Point; b: Point };

export type Tool = Shape["kind"];

export const TOOLS: Tool[] = ["line", "angle", "circle", "box", "plane"];

/** The moments of a swing a frame can be marked as, in the order they happen. */
export type SwingPhase = "address" | "top" | "impact" | "finish";

export const PHASES: SwingPhase[] = ["address", "top", "impact", "finish"];

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** The angle at `vertex` between the arms to `a` and `b`, in whole degrees from 0 to 180. */
export function angleAt(a: Point, vertex: Point, b: Point): number {
  const first = Math.atan2(a.y - vertex.y, a.x - vertex.x);
  const second = Math.atan2(b.y - vertex.y, b.x - vertex.x);
  let degrees = Math.abs(((second - first) * 180) / Math.PI);
  if (degrees > 180) {
    degrees = 360 - degrees;
  }
  return Math.round(degrees);
}

/**
 * The line through `a` and `b` stretched to the edges of a `width` × `height` frame, or
 * null when the two points are the same.
 */
export function extendLine(
  a: Point,
  b: Point,
  width: number,
  height: number,
): [Point, Point] | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx === 0 && dy === 0) {
    return null;
  }
  // Walk from `a` along the line in both directions until it leaves the frame.
  const reach = (direction: 1 | -1): Point => {
    let t = Infinity;
    if (dx !== 0) {
      t = Math.min(t, ((direction * dx > 0 ? width : 0) - a.x) / (direction * dx));
    }
    if (dy !== 0) {
      t = Math.min(t, ((direction * dy > 0 ? height : 0) - a.y) / (direction * dy));
    }
    return { x: a.x + direction * dx * t, y: a.y + direction * dy * t };
  };
  return [reach(-1), reach(1)];
}

/** A shape too small to be meant (a tap rather than a drag) is not kept. */
export function isTooSmall(shape: Shape, minimum: number): boolean {
  switch (shape.kind) {
    case "circle":
      return shape.radius < minimum;
    case "angle":
      return distance(shape.vertex, shape.a) < minimum || distance(shape.vertex, shape.b) < minimum;
    default:
      return distance(shape.a, shape.b) < minimum;
  }
}

/** Phones film at 30 frames a second unless told otherwise; slow motion at more. */
export const DEFAULT_FRAME_DURATION = 1 / 30;

/**
 * The time `frames` frames on from `time` (back when negative), in the middle of that
 * frame so the browser shows it and not its neighbour, within the video.
 */
export function stepFrames(
  time: number,
  frames: number,
  frameDuration: number,
  duration: number,
): number {
  const target =
    (Math.floor((time + frames * frameDuration) / frameDuration) + 0.5) * frameDuration;
  return clamp(target, 0, Math.max(0, duration - frameDuration / 2));
}

/**
 * A frame's duration from the gaps between frames seen while playing: the smallest gap,
 * since a slow device skips frames but never shows them closer together than they are.
 * Null until there are enough to trust.
 */
export function estimateFrameDuration(gaps: number[]): number | null {
  const usable = gaps.filter((gap) => gap > 1 / 1000 && gap < 0.2);
  if (usable.length < 5) {
    return null;
  }
  return Math.min(...usable);
}

/**
 * Two swings lined up on one moment each (`syncA`, `syncB`): the range of the shared
 * clock, where 0 is that moment, over which both videos have a frame.
 */
export function sharedRange(
  syncA: number,
  durationA: number,
  syncB: number,
  durationB: number,
): { start: number; end: number } {
  return {
    start: Math.max(-syncA, -syncB),
    end: Math.max(Math.max(-syncA, -syncB), Math.min(durationA - syncA, durationB - syncB)),
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** A time as seconds with two decimals, the way a video tool shows it: "1.27 s". */
export function formatSeconds(seconds: number, locale: Locale): string {
  const number = new Intl.NumberFormat(intlLocale(locale), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(seconds);
  return `${number} s`;
}
