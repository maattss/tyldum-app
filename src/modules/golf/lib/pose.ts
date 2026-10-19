import { PoseLandmarker } from "@mediapipe/tasks-vision";
import { type Point, type PoseFrame, swingWindow } from "../domain/swing";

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
 * then has each frame twice, and the second is noticed and skipped.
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

export async function createPoseReader(assets: PoseAssets): Promise<PoseLandmarker> {
  const fileset = { wasmLoaderPath: assets.wasmLoaderPath, wasmBinaryPath: assets.wasmBinaryPath };
  const options = (delegate: "GPU" | "CPU") => ({
    baseOptions: { modelAssetPath: assets.modelPath, delegate },
    runningMode: "VIDEO" as const,
    numPoses: 1,
  });

  // The GPU is much faster on a phone; a browser without WebGL2 falls back to the CPU.
  try {
    return await PoseLandmarker.createFromOptions(fileset, options("GPU"));
  } catch {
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

  const context = canvas.getContext("2d", { willReadFrequently: true });

  if (context === null) {
    throw new Error("No canvas to draw the frames on");
  }

  // Each reading gets the next timestamp: the model wants them rising, and the second pass
  // goes back in the video.
  let stamp = 0;
  let previous: Uint8ClampedArray | null = null;

  async function readAt(t: number): Promise<PoseFrame | null> {
    signal?.throwIfAborted();
    await seek(video, t);
    context!.drawImage(video, 0, 0, canvas.width, canvas.height);

    // The same picture as the frame before (a 30 fps video read at 60): nothing new.
    const signature = context!.getImageData(0, 0, canvas.width, canvas.height).data;

    if (previous !== null && same(previous, signature)) {
      return null;
    }

    previous = signature;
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
    const frame = await readAt(t);

    if (frame) {
      look.push(frame);
    }

    onProgress?.(0.3 * Math.min(1, (t + lookStep) / duration));
  }

  const window = swingWindow(look, canvas.width / canvas.height) ?? { from: 0, to: duration };
  const to = Math.min(window.to, duration);
  const step = Math.max(1 / READ_FPS, (to - window.from) / MAX_FRAMES);
  const swing: PoseFrame[] = [];

  previous = null;

  for (let t = window.from; t < to; t += step) {
    const frame = await readAt(t);

    if (frame) {
      swing.push(frame);
    }

    onProgress?.(0.3 + 0.7 * Math.min(1, (t + step - window.from) / (to - window.from)));
  }

  // The quick look outside the swing, every frame inside it.
  return [...look.filter((frame) => frame.t < window.from || frame.t >= to), ...swing].toSorted(
    (a, b) => a.t - b.t,
  );
}

/**
 * Whether two frames are the same picture. Compared on every 97th byte, which is plenty
 * to tell a new frame of a moving golfer from the same frame drawn twice.
 */
function same(a: Uint8ClampedArray, b: Uint8ClampedArray): boolean {
  if (a.length !== b.length) {
    return false;
  }

  for (let index = 0; index < a.length; index += 97) {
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

/** Seek and wait until the frame at that time can be read. */
function seek(video: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => {
      video.removeEventListener("seeked", done);
      video.removeEventListener("error", failed);
      resolve();
    };
    const failed = () => {
      video.removeEventListener("seeked", done);
      video.removeEventListener("error", failed);
      reject(new Error("The video could not be read"));
    };

    video.addEventListener("seeked", done);
    video.addEventListener("error", failed);
    video.currentTime = t;
  });
}
