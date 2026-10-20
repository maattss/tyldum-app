import { note, videoState } from "./diagnostics";

/** How long a video may take to say what it is before the reading gives up on it. */
const LOAD_TIMEOUT_MS = 15_000;

/**
 * A second, hidden video element for reading frames, so the one on screen is never
 * seeked by the reading. On an iPhone, a hundred seeks and canvas copies of a 4K HEVC
 * video left the visible player black (the lines still moved over it) until it was
 * reloaded. In the page but out of sight, as Safari decodes a detached video unreliably;
 * removed afterwards to free its decoder.
 */
export async function readingVideo(
  src: string,
  signal?: AbortSignal,
): Promise<{
  video: HTMLVideoElement;
  release: () => void;
}> {
  const video = document.createElement("video");

  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.setAttribute("aria-hidden", "true");
  Object.assign(video.style, {
    position: "fixed",
    left: "0",
    top: "0",
    width: "1px",
    height: "1px",
    opacity: "0",
    pointerEvents: "none",
  });
  video.src = src;
  document.body.append(video);

  const release = () => {
    video.removeAttribute("src");
    video.load();
    video.remove();
  };

  const started = performance.now();

  try {
    // Never waiting forever: an iPhone out of video decoders may answer neither way, and a
    // reading that hangs here held its decoder and blocked "Try again" until a reload.
    await new Promise<void>((resolve, reject) => {
      if (video.readyState >= 1) {
        resolve();
        return;
      }

      const timer = setTimeout(
        () => reject(new Error("The video did not load in time")),
        LOAD_TIMEOUT_MS,
      );
      const finish = (error?: Error) => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", aborted);

        if (error) {
          reject(error);
        } else {
          resolve();
        }
      };
      const aborted = () => finish(new DOMException("Aborted", "AbortError"));

      video.addEventListener("loadedmetadata", () => finish(), { once: true });
      video.addEventListener("error", () => finish(new Error("The video would not load")), {
        once: true,
      });
      signal?.addEventListener("abort", aborted, { once: true });
    });
  } catch (error) {
    note("reading video failed to load", {
      ms: Math.round(performance.now() - started),
      reason: String(error),
      ...videoState(video),
    });
    release();
    throw error;
  }

  note("reading video loaded", {
    ms: Math.round(performance.now() - started),
    ...videoState(video),
  });

  return { video, release };
}
