/**
 * A second, hidden video element for reading frames, so the one on screen is never
 * seeked by the reading. On an iPhone, a hundred seeks and canvas copies of a 4K HEVC
 * video left the visible player black (the lines still moved over it) until it was
 * reloaded. In the page but out of sight, as Safari decodes a detached video unreliably;
 * removed afterwards to free its decoder.
 */
export async function readingVideo(src: string): Promise<{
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

  try {
    await new Promise<void>((resolve, reject) => {
      if (video.readyState >= 1) {
        resolve();
        return;
      }

      video.addEventListener("loadedmetadata", () => resolve(), { once: true });
      video.addEventListener("error", () => reject(new Error("The video would not load")), {
        once: true,
      });
    });
  } catch (error) {
    release();
    throw error;
  }

  return { video, release };
}
