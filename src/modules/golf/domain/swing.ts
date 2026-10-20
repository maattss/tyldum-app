/**
 * A golf swing read from a phone video by pose estimation (MediaPipe's 33 body landmarks
 * per frame): where the swing's phases are, and a few measurements a coach would look at.
 *
 * These are signs, not launch-monitor numbers. Video sees the body, not the club face or
 * the club's path, and the landmarks are estimates that wobble from frame to frame; the
 * depth (z) is the weakest of the three axes. The pages say so wherever the numbers show.
 */

/** One landmark: x and y as a fraction of the frame (image) or metres from the hips (world). */
export type Point = { x: number; y: number; z: number; visibility: number };

/** The landmarks found in one video frame, or null where no body was found. */
export type PoseFrame = {
  /** Seconds into the video. */
  t: number;
  /** 33 landmarks, x and y from 0 to 1 across and down the frame. */
  image: Point[] | null;
  /** 33 landmarks in metres, centred between the hips. */
  world: Point[] | null;
};

export const CAMERA_ANGLES = ["down_the_line", "face_on"] as const;
export type CameraAngle = (typeof CAMERA_ANGLES)[number];

export const SWING_PHASES = ["address", "top", "impact", "finish"] as const;
export type SwingPhase = (typeof SWING_PHASES)[number];

/** Each phase's time in seconds. */
export type Phases = Record<SwingPhase, number>;

/** Whether `phase` can move to `time` and still come after the one before and before the next. */
export function fitsBetween(phases: Phases, phase: SwingPhase, time: number): boolean {
  const index = SWING_PHASES.indexOf(phase);
  const before = index > 0 ? phases[SWING_PHASES[index - 1]!] : -Infinity;
  const after = index < SWING_PHASES.length - 1 ? phases[SWING_PHASES[index + 1]!] : Infinity;

  return time > before && time < after;
}

/** MediaPipe's landmark numbers for the joints used here. */
export const LANDMARK = {
  nose: 0,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
} as const;

/** Bones to draw over the video, as pairs of landmark numbers. */
export const SKELETON: readonly (readonly [number, number])[] = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
];

type Vec = { x: number; y: number };

/** An item that must be there: a landmark by number, or a frame by index. */
function at<T>(list: readonly T[], index: number): T {
  const item = list[index];

  if (item === undefined) {
    throw new Error(`Nothing at ${index}`);
  }

  return item;
}

function mid(a: Point, b: Point): Point {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    z: (a.z + b.z) / 2,
    visibility: Math.min(a.visibility, b.visibility),
  };
}

/** Image landmarks in pixels, so an angle on a portrait video is not squashed. */
function toPixels(point: Point, aspect: number): Vec {
  return { x: point.x * aspect, y: point.y };
}

function distance(a: Vec, b: Vec): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

const hands = (points: Point[]) =>
  mid(at(points, LANDMARK.leftWrist), at(points, LANDMARK.rightWrist));
const hips = (points: Point[]) => mid(at(points, LANDMARK.leftHip), at(points, LANDMARK.rightHip));
const shoulders = (points: Point[]) =>
  mid(at(points, LANDMARK.leftShoulder), at(points, LANDMARK.rightShoulder));

/** Frames with a body in them, in time order. */
function found(frames: readonly PoseFrame[]): (PoseFrame & { image: Point[] })[] {
  return frames
    .filter((frame): frame is PoseFrame & { image: Point[] } => frame.image !== null)
    .toSorted((a, b) => a.t - b.t);
}

/** A moving average over `radius` frames each side, to calm the landmarks' wobble. */
export function smooth(values: readonly number[], radius = 2): number[] {
  return values.map((_, index) => {
    const from = Math.max(0, index - radius);
    const to = Math.min(values.length, index + radius + 1);
    const window = values.slice(from, to);

    return window.reduce((sum, value) => sum + value, 0) / window.length;
  });
}

/** Margin kept before and after the swing found in a quick look, in seconds. */
const WINDOW_MARGIN = 0.6;

/**
 * Where in a video the swing is, from a quick look at a few frames a second: from just
 * before the hands first move fast to just after they last do. The rest (walking up,
 * waggles, standing at the finish) needs no frame-by-frame reading. Null when nothing
 * moves fast, so the whole video is read.
 */
export function swingWindow(
  frames: readonly PoseFrame[],
  aspect: number,
): { from: number; to: number } | null {
  const body = found(frames);
  const fast: number[] = [];

  body.forEach((frame, index) => {
    const previous = body[index - 1];

    if (previous === undefined) {
      return;
    }

    const torso = distance(
      toPixels(shoulders(frame.image), aspect),
      toPixels(hips(frame.image), aspect),
    );
    const moved = distance(
      toPixels(hands(frame.image), aspect),
      toPixels(hands(previous.image), aspect),
    );
    const speed = torso === 0 ? 0 : moved / torso / Math.max(frame.t - previous.t, 1e-3);

    // Faster than any waggle: the backswing and through.
    if (speed > 1.5) {
      fast.push(previous.t, frame.t);
    }
  });

  if (fast.length === 0) {
    return null;
  }

  return {
    from: Math.max(0, Math.min(...fast) - WINDOW_MARGIN),
    to: Math.max(...fast) + WINDOW_MARGIN,
  };
}

/** Below this speed (torso lengths a second) the hands count as still. */
const STILL = 0.6;

/**
 * Where the swing's four phases are, from the path of the hands (the midpoint of the
 * wrists): still at address, highest at the top, lowest and fastest through impact, and
 * high and slowing at the finish. Null when the video holds too little of a body to tell.
 *
 * The finish is often higher than the top, so the top is the highest point before the
 * fastest moment (the downswing), not the highest point overall.
 */
export function findPhases(frames: readonly PoseFrame[], aspect: number): Phases | null {
  const body = found(frames);

  if (body.length < 10) {
    return null;
  }

  // Smoothing by time, whatever the frame rate. The hands' height (for the top and impact)
  // gets about ±1/30 s, as more lags them by a frame through impact; their speed (for
  // address and finish, telling still from moving) gets ±1/15 s, as a frame's wobble
  // divided by a 30th of a second looks like movement.
  const spacing = median(body.slice(1).map((frame, index) => frame.t - at(body, index).t));
  const span = (seconds: number) => Math.max(1, Math.round(seconds / Math.max(spacing, 1e-3)));
  const rawY = body.map((frame) => hands(frame.image).y);
  const rawX = body.map((frame) => hands(frame.image).x * aspect);
  const handY = smooth(rawY, span(1 / 30));
  const steadyY = smooth(rawY, span(1 / 15));
  const steadyX = smooth(rawX, span(1 / 15));
  const torso = median(
    body.map((frame) =>
      distance(toPixels(shoulders(frame.image), aspect), toPixels(hips(frame.image), aspect)),
    ),
  );
  const speed = body.map((frame, index) => {
    const previous = body[index - 1];

    if (previous === undefined || torso === 0) {
      return 0;
    }

    const moved = Math.hypot(
      (steadyX[index] ?? 0) - (steadyX[index - 1] ?? 0),
      (steadyY[index] ?? 0) - (steadyY[index - 1] ?? 0),
    );

    return moved / torso / Math.max(frame.t - previous.t, 1e-3);
  });

  const fastest = argMax(speed, 0, speed.length);
  const top = argMin(handY, 0, fastest);

  // Address: going back from the top, past the pause at the top itself (the hands are
  // nearly still there too) to below halfway down, then on to where the hands were still.
  const lowest = Math.max(...handY.slice(0, top + 1));
  const halfway = ((handY[top] ?? 0) + lowest) / 2;
  let address = 0;
  let below = false;

  for (let index = top; index > 0; index--) {
    below ||= (handY[index] ?? 0) > halfway;

    if (below && (speed[index] ?? 0) < STILL) {
      address = index;
      break;
    }
  }

  // Impact: the lowest the hands get on the way down, before they rise past the shoulders.
  // (Checked frame by frame against a 30 fps video: this lands on the frame of impact.)
  const shoulderY = shoulders(at(body, address).image).y;
  let end = body.length;

  for (let index = top + 1; index < body.length; index++) {
    if ((handY[index] ?? 0) > shoulderY && (handY[index + 1] ?? Infinity) < shoulderY) {
      end = index + 1;
      break;
    }
  }

  const impact = argMax(handY, top + 1, end);

  // Finish: after impact, the hands at their highest, or where they come to rest.
  let finish = argMin(handY, impact + 1, body.length);

  for (let index = impact + 1; index < body.length; index++) {
    if ((handY[index] ?? 1) < shoulderY && (speed[index] ?? 0) < STILL) {
      finish = index;
      break;
    }
  }

  if (!(address < top && top < impact && impact < finish)) {
    return null;
  }

  return {
    address: at(body, address).t,
    top: at(body, top).t,
    impact: at(body, impact).t,
    finish: at(body, finish).t,
  };
}

function argMax(values: readonly number[], from: number, to: number): number {
  let best = from;

  for (let index = from; index < Math.min(to, values.length); index++) {
    if ((values[index] ?? -Infinity) > (values[best] ?? -Infinity)) {
      best = index;
    }
  }

  return best;
}

function argMin(values: readonly number[], from: number, to: number): number {
  let best = from;

  for (let index = from; index < Math.min(to, values.length); index++) {
    if ((values[index] ?? Infinity) < (values[best] ?? Infinity)) {
      best = index;
    }
  }

  return best;
}

function median(values: readonly number[]): number {
  const sorted = values.toSorted((a, b) => a - b);

  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/**
 * What the video shows of the swing. Lengths are in centimetres, scaled from the torso's
 * length in the world landmarks; angles in degrees. Null where the camera angle cannot
 * show it (early extension and the hands' path need the camera down the line) or the body
 * was not found at that phase.
 */
export type SwingMeasurements = {
  /** Forward bend of the spine (hips to shoulders) from upright, at address and impact. */
  spineAtAddress: number | null;
  spineAtImpact: number | null;
  /** How far the hips moved toward the ball from address to impact; positive is toward it. */
  earlyExtension: number | null;
  /** How far the head (nose) moved from address to the top and to impact. */
  headToTop: number | null;
  headToImpact: number | null;
  /**
   * The hands' path from shoulder height down toward the hips: how much further from the
   * body (toward the ball) they come down than they went up. Positive is outside: over
   * the top.
   */
  handsOutside: number | null;
};

/** The body's torso, hips to shoulders, in metres from the world landmarks. */
function worldTorso(frame: PoseFrame): number | null {
  return frame.world === null ? null : distance(shoulders(frame.world), hips(frame.world));
}

/** Seen from the side, the shoulders are narrow next to the torso; face on, they are wide. */
export function guessCameraAngle(frames: readonly PoseFrame[], aspect: number): CameraAngle {
  const ratios = found(frames).map((frame) => {
    const left = toPixels(at(frame.image, LANDMARK.leftShoulder), aspect);
    const right = toPixels(at(frame.image, LANDMARK.rightShoulder), aspect);
    const torso = distance(
      toPixels(shoulders(frame.image), aspect),
      toPixels(hips(frame.image), aspect),
    );

    return torso === 0 ? 0 : distance(left, right) / torso;
  });

  return median(ratios.slice(0, Math.max(1, Math.ceil(ratios.length / 4)))) > 0.55
    ? "face_on"
    : "down_the_line";
}

/** The frame nearest a time, if a body was found in it. */
export function frameAt(
  frames: readonly PoseFrame[],
  t: number,
): (PoseFrame & { image: Point[] }) | null {
  let best: PoseFrame | null = null;

  for (const frame of frames) {
    if (best === null || Math.abs(frame.t - t) < Math.abs(best.t - t)) {
      best = frame;
    }
  }

  return best?.image ? (best as PoseFrame & { image: Point[] }) : null;
}

const round = (value: number) => Math.round(value * 10) / 10;

export function measureSwing(
  frames: readonly PoseFrame[],
  phases: Phases,
  camera: CameraAngle,
  aspect: number,
): SwingMeasurements {
  const address = frameAt(frames, phases.address);
  const top = frameAt(frames, phases.top);
  const impact = frameAt(frames, phases.impact);
  const empty: SwingMeasurements = {
    spineAtAddress: null,
    spineAtImpact: null,
    earlyExtension: null,
    headToTop: null,
    headToImpact: null,
    handsOutside: null,
  };

  if (address === null) {
    return empty;
  }

  const px = (point: Point) => toPixels(point, aspect);
  const torsoPixels = distance(px(shoulders(address.image)), px(hips(address.image)));
  const torsoMetres = worldTorso(address);
  // Centimetres per pixel unit, from the torso's length in both.
  const scale = torsoMetres !== null && torsoPixels > 0 ? (torsoMetres * 100) / torsoPixels : null;
  const cm = (pixels: number) => (scale === null ? null : round(pixels * scale));

  // Down the line, the golfer faces the ball: the side the hands are on at address.
  const facing = Math.sign(px(hands(address.image)).x - px(hips(address.image)).x) || 1;

  const spine = (frame: (PoseFrame & { image: Point[] }) | null) => {
    if (frame === null) {
      return null;
    }

    const from = px(hips(frame.image));
    const to = px(shoulders(frame.image));

    return round((Math.atan2(Math.abs(to.x - from.x), from.y - to.y) * 180) / Math.PI);
  };

  const head = (frame: (PoseFrame & { image: Point[] }) | null) =>
    frame === null
      ? null
      : cm(distance(px(at(frame.image, LANDMARK.nose)), px(at(address.image, LANDMARK.nose))));

  const downTheLine = camera === "down_the_line";

  return {
    spineAtAddress: downTheLine ? spine(address) : null,
    spineAtImpact: downTheLine ? spine(impact) : null,
    earlyExtension:
      downTheLine && impact !== null
        ? cm((px(hips(impact.image)).x - px(hips(address.image)).x) * facing)
        : null,
    headToTop: head(top),
    headToImpact: head(impact),
    handsOutside: downTheLine ? handsOutside(frames, phases, address, facing, aspect, cm) : null,
  };
}

/**
 * Over the top, seen down the line: where the hands cross a height going up and coming
 * down; further toward the ball on the way down is outside the backswing's path.
 *
 * Measured at nine heights from the shoulders to most of the way down to the hips, and
 * the median kept. At one height (the shoulders) the number was mostly noise: down the
 * line the wrists are half hidden and blurred at 30 fps, and two readings of the same
 * video gave 15 and 5 cm. Over the band they gave 5.3 and 5.7.
 */
function handsOutside(
  frames: readonly PoseFrame[],
  phases: Phases,
  address: PoseFrame & { image: Point[] },
  facing: number,
  aspect: number,
  cm: (pixels: number) => number | null,
): number | null {
  const shoulderY = shoulders(address.image).y;
  const hipY = hips(address.image).y;
  const body = found(frames);
  const path = (from: number, to: number) =>
    body.filter((frame) => frame.t >= from && frame.t <= to).map((frame) => hands(frame.image));
  const up = path(phases.address, phases.top);
  const down = path(phases.top, phases.impact);

  // Where a path first passes a height, interpolated between the two frames either side.
  const crossing = (points: Point[], level: number) => {
    for (let index = 1; index < points.length; index++) {
      const before = at(points, index - 1);
      const after = at(points, index);

      if ((before.y - level) * (after.y - level) <= 0 && before.y !== after.y) {
        const share = (level - before.y) / (after.y - before.y);

        return (before.x + (after.x - before.x) * share) * aspect;
      }
    }

    return null;
  };

  const gaps: number[] = [];

  for (let step = 0; step <= 8; step++) {
    const level = shoulderY + (hipY - shoulderY) * 0.8 * (step / 8);
    const going = crossing(up, level);
    const coming = crossing(down, level);

    if (going !== null && coming !== null) {
      gaps.push((coming - going) * facing);
    }
  }

  return gaps.length < 3 ? null : cm(median(gaps));
}

/** A measurement past a coach's usual line, and the fault finder's cause it points to. */
export type SwingSign = {
  id: "over_the_top" | "early_extension" | "posture_lost" | "head_moves";
  fault: "slice" | "contact";
  cause: string;
};

/**
 * Where the numbers say more than the wobble in them: lines a coach would use, set wide
 * enough that a frame's noise does not cross them (a few centimetres, a few degrees). The
 * hands' path varied by about 3 cm between two readings of one video, hence 8 there.
 */
export const SIGN_LINES = {
  handsOutside: 8,
  earlyExtension: 5,
  spineLost: 5,
  headToImpact: 10,
} as const;

export function swingSigns(measured: SwingMeasurements): SwingSign[] {
  const signs: SwingSign[] = [];
  const { handsOutside, earlyExtension, spineAtAddress, spineAtImpact, headToImpact } = measured;

  if (handsOutside !== null && handsOutside > SIGN_LINES.handsOutside) {
    signs.push({ id: "over_the_top", fault: "slice", cause: "over-the-top" });
  }

  if (earlyExtension !== null && earlyExtension > SIGN_LINES.earlyExtension) {
    signs.push({ id: "early_extension", fault: "contact", cause: "posture-lost" });
  }

  if (
    spineAtAddress !== null &&
    spineAtImpact !== null &&
    spineAtAddress - spineAtImpact > SIGN_LINES.spineLost
  ) {
    signs.push({ id: "posture_lost", fault: "contact", cause: "posture-lost" });
  }

  if (headToImpact !== null && headToImpact > SIGN_LINES.headToImpact) {
    signs.push({ id: "head_moves", fault: "contact", cause: "posture-lost" });
  }

  return signs;
}
