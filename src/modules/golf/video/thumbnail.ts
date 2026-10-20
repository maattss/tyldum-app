import type { SwingVideo } from "./store";

const THUMBNAIL_WIDTH = 160;

/**
 * A video's length and size, and a small picture of an early frame for the list. Anything
 * the browser cannot read (a format it does not play) comes back as null, and the video is
 * kept all the same.
 */
export async function readVideo(
  blob: Blob,
): Promise<Pick<SwingVideo, "duration" | "width" | "height" | "thumbnail">> {
  const empty = { duration: null, width: null, height: null, thumbnail: null };
  const url = URL.createObjectURL(blob);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;

  try {
    await withTimeout(once(video, "loadedmetadata"), 8000);
    if (video.duration === Infinity) {
      // A recording without its length in the header (WebM from a browser): seeking past
      // the end makes the browser find it.
      video.currentTime = Number.MAX_SAFE_INTEGER;
      await withTimeout(once(video, "durationchange"), 4000).catch(() => undefined);
    }
    const details = {
      duration: Number.isFinite(video.duration) ? video.duration : null,
      width: video.videoWidth || null,
      height: video.videoHeight || null,
    };
    try {
      // Safari paints no frame of a video that has never played, so start it, muted.
      await video.play().catch(() => undefined);
      video.pause();
      video.currentTime = Math.min(0.1, (details.duration ?? 0) / 2);
      await withTimeout(once(video, "seeked"), 4000);
      return { ...details, thumbnail: drawFrame(video) };
    } catch {
      return { ...details, thumbnail: null };
    }
  } catch {
    return empty;
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

function drawFrame(video: HTMLVideoElement): string | null {
  if (!video.videoWidth || !video.videoHeight) {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = THUMBNAIL_WIDTH;
  canvas.height = Math.round((THUMBNAIL_WIDTH * video.videoHeight) / video.videoWidth);
  const context = canvas.getContext("2d");
  if (!context) {
    return null;
  }
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.7);
}

function once(target: EventTarget, event: string): Promise<void> {
  return new Promise((resolve, reject) => {
    target.addEventListener(event, () => resolve(), { once: true });
    target.addEventListener("error", () => reject(new Error(`No ${event}`)), { once: true });
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("Timed out")), ms)),
  ]);
}
