import { PoseLandmarker } from "@mediapipe/tasks-vision";
import type { Point, PoseFrame } from "../domain/swing";

/**
 * Where MediaPipe's runtime and the pose model come from. The runtime ships with the npm
 * package (bundled as hashed assets, see pose-assets.ts); the model is Google's, pinned to
 * one version.
 */
export type PoseAssets = { wasmLoaderPath: string; wasmBinaryPath: string; modelPath: string };

/** The "full" model: slower than "lite", but steadier on a fast swing; 9 MB, cached. */
export const POSE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task";

/** At most this many frames a second are read; a phone's 30 or 60 fps video gives all its own. */
const MAX_FPS = 60;

/** A long video is read more sparsely, so a whole round's clip does not take minutes. */
const MAX_FRAMES = 420;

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
 * The body in every frame of a video, read by seeking through it rather than playing it,
 * so no frame is skipped on a slow phone. `onProgress` gets 0 to 1.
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

  const step = Math.max(1 / MAX_FPS, duration / MAX_FRAMES);
  const frames: PoseFrame[] = [];
  const canvas = document.createElement("canvas");
  const width = Math.min(READ_WIDTH, video.videoWidth || READ_WIDTH);

  canvas.width = width;
  canvas.height = Math.round((width * video.videoHeight) / Math.max(1, video.videoWidth));

  const context = canvas.getContext("2d");

  if (context === null) {
    throw new Error("No canvas to draw the frames on");
  }

  let lastStamp = -1;

  for (let t = 0; t < duration; t += step) {
    signal?.throwIfAborted();
    await seek(video, t);

    // Timestamps must rise strictly, even where two seeks land on the same frame.
    const stamp = Math.max(lastStamp + 1, Math.round(t * 1000));
    lastStamp = stamp;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const result = reader.detectForVideo(canvas, stamp);

    frames.push({
      t: video.currentTime,
      image: copy(result.landmarks[0]),
      world: copy(result.worldLandmarks[0]),
    });
    onProgress?.(Math.min(1, (t + step) / duration));
  }

  return frames;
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
