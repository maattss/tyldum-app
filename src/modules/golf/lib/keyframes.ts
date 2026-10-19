import { MAX_KEYFRAME_LENGTH } from "../contract";
import {
  frameAt,
  type Phases,
  type PoseFrame,
  SKELETON,
  SWING_PHASES,
  type SwingPhase,
} from "../domain/swing";

/** Keyframes this wide: enough to see a position, small enough for four in a saved swing. */
const WIDTH = 240;

/**
 * A small JPEG of each phase with the body's lines drawn on, for the saved swing: the
 * video stays on the phone, so these are what any other device sees.
 */
export async function captureKeyframes(
  video: HTMLVideoElement,
  frames: readonly PoseFrame[],
  phases: Phases,
): Promise<{ phase: SwingPhase; image: string }[]> {
  const canvas = document.createElement("canvas");
  const height = Math.round((WIDTH * video.videoHeight) / Math.max(1, video.videoWidth));

  canvas.width = WIDTH;
  canvas.height = height;

  const context = canvas.getContext("2d");

  if (context === null) {
    return [];
  }

  const shots: { phase: SwingPhase; image: string }[] = [];

  for (const phase of SWING_PHASES) {
    await seek(video, phases[phase]);
    context.drawImage(video, 0, 0, WIDTH, height);

    const frame = frameAt(frames, phases[phase]);

    if (frame !== null) {
      context.lineWidth = 2;
      context.strokeStyle = "rgba(228, 196, 111, 0.9)";

      for (const [from, to] of SKELETON) {
        const a = frame.image[from];
        const b = frame.image[to];

        if (a && b) {
          context.beginPath();
          context.moveTo(a.x * WIDTH, a.y * height);
          context.lineTo(b.x * WIDTH, b.y * height);
          context.stroke();
        }
      }
    }

    // Lower the quality until it fits; a 240 px frame rarely needs a second try.
    for (const quality of [0.75, 0.6, 0.45, 0.3]) {
      const image = canvas.toDataURL("image/jpeg", quality);

      if (image.length <= MAX_KEYFRAME_LENGTH) {
        shots.push({ phase, image });
        break;
      }
    }
  }

  return shots;
}

/** How long to wait for a seek before drawing whatever frame is showing. */
const SEEK_TIMEOUT_MS = 4000;

/**
 * Seek and wait for the frame. Safari does not always say "seeked" (a seek to where the
 * video already is, or a 4K video still loading), so the wait gives up after a while
 * rather than hanging the save.
 */
function seek(video: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((resolve) => {
    if (Math.abs(video.currentTime - t) < 1e-3) {
      resolve();
      return;
    }

    const timer = setTimeout(done, SEEK_TIMEOUT_MS);

    function done() {
      clearTimeout(timer);
      video.removeEventListener("seeked", done);
      resolve();
    }

    video.addEventListener("seeked", done);
    video.pause();
    video.currentTime = t;
  });
}
