import { PoseLandmarker } from "@mediapipe/tasks-vision";
import { type Point, type PoseFrame, swingWindow } from "../domain/swing";
import { note, videoState } from "./diagnostics";
import { seek } from "./seek";

/**
 * Where MediaPipe's runtime and the pose model come from. The runtime ships with the npm
 * package (bundled as hashed assets, see pose-assets.ts); the model is Google's, pinned to
 * one version.
 */
export type PoseAssets = { wasmLoaderPath: string; wasmBinaryPath: string; modelPath: string };

/** The "full" model: slower than "lite", but steadier on a fast swing; 9 MB, cached. */
export const POSE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task";

/** The quick look for where the swing is, in frames a second. */
const LOOK_FPS = 10;

/**
 * The swing itself is read at up to 60 frames a second; a phone's usual 30 fps video
 * then has each frame twice, which is noticed, and the rest is read at 30.
 */
const READ_FPS = 60;

/** A long swing window is read more sparsely, so a long clip does not take minutes. */
const MAX_FRAMES = 300;

/**
 * Each frame is drawn at this width before it is read. Safari hands a phone video's
 * frames to WebGL without its rotation, so the model saw a different picture from the one
 * on screen; drawn to a canvas, the frame is upright and the landmarks match it. A 4K
 * frame is also far slower to read than one this size, and no more accurate.
 */
const READ_WIDTH = 720;

/** Frames are told apart on a copy this wide: a few thousand bytes, not a few million. */
const SIGNATURE_WIDTH = 48;

/**
 * Seeks that give up this many times in a row stop the reading. A phone out of video
 * decoders (2026-10-19: stuck at 1 % until a reload) gives up on every seek, and going on
 * would take minutes and read the same frame each time.
 */
const MAX_STALLED_SEEKS = 3;

/** The phone stopped answering seeks; reloading the page usually frees it. */
export class StalledError extends Error {
  constructor() {
    super("The video stopped answering seeks");
    this.name = "StalledError";
  }
}

/** How long loading the model may take (9 MB on a phone's network) before giving up. */
const MODEL_TIMEOUT_MS = 60_000;

let shared: Promise<PoseLandmarker> | null = null;

/**
 * The pose model, loaded once and kept for every reading. Each new one took a WebGL
 * context, which Safari frees only when it gets round to it and caps in number; a lost
 * context makes the model find no body at all, with no error.
 */
export function getPoseReader(assets: PoseAssets): Promise<PoseLandmarker> {
  shared ??= withTimeout(createPoseReader(assets), MODEL_TIMEOUT_MS, "The pose model").catch(
    (error: unknown) => {
      shared = null;
      note("pose model failed", { reason: String(error) });
      throw error;
    },
  );

  return shared;
}

function withTimeout<T>(promise: Promise<T>, ms: number, what: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${what} took too long`)), ms);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * The model's timestamps must rise across every reading it does, as it is shared: each
 * reading carries on from the last.
 */
let stamp = 0;

async function createPoseReader(assets: PoseAssets): Promise<PoseLandmarker> {
  const fileset = { wasmLoaderPath: assets.wasmLoaderPath, wasmBinaryPath: assets.wasmBinaryPath };
  const options = (delegate: "GPU" | "CPU") => ({
    baseOptions: { modelAssetPath: assets.modelPath, delegate },
    runningMode: "VIDEO" as const,
    numPoses: 1,
  });

  // The GPU is much faster on a phone; a browser without WebGL2 falls back to the CPU.
  try {
    const reader = await PoseLandmarker.createFromOptions(fileset, options("GPU"));

    note("pose model ready", { delegate: "GPU" });

    return reader;
  } catch (error) {
    note("pose model on the GPU failed, using the CPU", { reason: String(error) });

    return await PoseLandmarker.createFromOptions(fileset, options("CPU"));
  }
}

/**
 * The body in the frames of a video that matter, in two passes: a quick look at 10 frames
 * a second to find where the swing is, then every frame of the swing (from just before
 * address to just after the finish). A 6 s clip of a 1.5 s swing is about 130 readings
 * instead of 390. Frames are reached by seeking rather than playing, so none is skipped on
 * a slow phone. `onProgress` gets 0 to 1.
 */
export async function readPoses(
  reader: PoseLandmarker,
  video: HTMLVideoElement,
  { onProgress, signal }: { onProgress?: (share: number) => void; signal?: AbortSignal } = {},
): Promise<PoseFrame[]> {
  const duration = video.duration;

  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error("The video has no length");
  }

  // A video served without range requests cannot seek, and every frame would be the first.
  if (video.seekable.length === 0) {
    throw new Error("The video cannot be searched");
  }

  const canvas = document.createElement("canvas");
  const width = Math.min(READ_WIDTH, video.videoWidth || READ_WIDTH);

  canvas.width = width;
  canvas.height = Math.round((width * video.videoHeight) / Math.max(1, video.videoWidth));

  // Not `willReadFrequently`: that keeps the canvas in memory rather than on the GPU, and
  // each 4K frame drawn into it is then copied off the GPU and scaled on the CPU. Only the
  // small signature canvas is read back.
  const context = canvas.getContext("2d");
  const signatureCanvas = document.createElement("canvas");

  signatureCanvas.width = SIGNATURE_WIDTH;
  signatureCanvas.height = Math.max(1, Math.round((SIGNATURE_WIDTH * canvas.height) / width));

  const signatureContext = signatureCanvas.getContext("2d", { willReadFrequently: true });

  if (context === null || signatureContext === null) {
    throw new Error("No canvas to draw the frames on");
  }

  let previous: Uint8ClampedArray | null = null;
  let stalled = 0;

  let gaveUp = 0;

  /**
   * The body at a time; null when `dense` and the frame is the one read just before, or
   * "skipped" when the seek gave up: the picture is then an older frame than `t`, and
   * its landmarks would be stamped at the wrong time.
   */
  async function readAt(t: number, dense: boolean): Promise<PoseFrame | null | "skipped"> {
    signal?.throwIfAborted();

    const reached = await seek(video, t);

    stalled = reached ? 0 : stalled + 1;

    if (stalled >= MAX_STALLED_SEEKS) {
      note("reading stalled", { at: Math.round(t * 1000) / 1000, gaveUp, ...videoState(video) });
      throw new StalledError();
    }

    if (!reached) {
      gaveUp += 1;
      return "skipped";
    }

    context!.drawImage(video, 0, 0, canvas.width, canvas.height);

    // The same picture as the frame before (a 30 fps video read at 60): nothing new. Only
    // in the dense pass; the quick look's frames are a tenth of a second apart.
    if (dense) {
      signatureContext!.drawImage(canvas, 0, 0, signatureCanvas.width, signatureCanvas.height);

      const signature = signatureContext!.getImageData(
        0,
        0,
        signatureCanvas.width,
        signatureCanvas.height,
      ).data;

      if (previous !== null && same(previous, signature)) {
        return null;
      }

      previous = signature;
    }

    stamp += 33;

    const result = reader.detectForVideo(canvas, stamp);

    return {
      t: video.currentTime,
      image: copy(result.landmarks[0]),
      world: copy(result.worldLandmarks[0]),
    };
  }

  const look: PoseFrame[] = [];
  const lookStep = 1 / LOOK_FPS;

  for (let t = 0; t < duration; t += lookStep) {
    const frame = await readAt(t, false);

    if (frame && frame !== "skipped") {
      look.push(frame);
    }

    onProgress?.(0.3 * Math.min(1, (t + lookStep) / duration));
  }

  const window = swingWindow(look, canvas.width / canvas.height) ?? { from: 0, to: duration };
  const to = Math.min(window.to, duration);
  let step = Math.max(1 / READ_FPS, (to - window.from) / MAX_FRAMES);
  const swing: PoseFrame[] = [];
  let reads = 0;
  let repeats = 0;

  previous = null;

  for (let t = window.from; t < to; t += step) {
    const frame = await readAt(t, true);

    if (frame === "skipped") {
      continue;
    }

    if (frame) {
      swing.push(frame);
    } else {
      repeats += 1;
    }

    // A video filmed at 30 fps shows each frame twice when read at 60, and each repeat is
    // a seek for nothing (a seek is most of a frame's time on a phone). A third of the
    // first dozen reads repeating says so; the rest is read at 30.
    reads += 1;

    if (reads === 12 && repeats >= 4) {
      step = Math.max(step, 1 / 30);
    }

    onProgress?.(0.3 + 0.7 * Math.min(1, (t + step - window.from) / (to - window.from)));
  }

  note("reading done", {
    look: look.length,
    swing: swing.length,
    gaveUp,
    window: [Math.round(window.from * 100) / 100, Math.round(to * 100) / 100],
    step: Math.round(step * 1000) / 1000,
  });

  // The quick look outside the swing, every frame inside it.
  return [...look.filter((frame) => frame.t < window.from || frame.t >= to), ...swing].toSorted(
    (a, b) => a.t - b.t,
  );
}

/** Whether two frames are the same picture, from their small copies. */
function same(a: Uint8ClampedArray, b: Uint8ClampedArray): boolean {
  if (a.length !== b.length) {
    return false;
  }

  for (let index = 0; index < a.length; index++) {
    if (a[index] !== b[index]) {
      return false;
    }
  }

  return true;
}

function copy(points: readonly Point[] | undefined): Point[] | null {
  return points === undefined
    ? null
    : points.map(({ x, y, z, visibility }) => ({ x, y, z, visibility }));
}
