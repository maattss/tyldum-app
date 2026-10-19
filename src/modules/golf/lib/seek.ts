/** How long to wait for a seek before going on with whatever frame is showing. */
const SEEK_TIMEOUT_MS = 4000;

/**
 * Seek and wait for the frame. Safari does not always say "seeked" (a seek to where the
 * video already is, or a 4K video still loading), so the wait gives up after a while
 * rather than hanging the reading or the save. Rejects if the video fails to decode.
 */
export function seek(video: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (Math.abs(video.currentTime - t) < 1e-3 && video.readyState >= 2) {
      resolve();
      return;
    }

    const timer = setTimeout(done, SEEK_TIMEOUT_MS);

    function stop() {
      clearTimeout(timer);
      video.removeEventListener("seeked", done);
      video.removeEventListener("error", failed);
    }

    function done() {
      stop();
      resolve();
    }

    function failed() {
      stop();
      reject(new Error("The video could not be read"));
    }

    video.addEventListener("seeked", done);
    video.addEventListener("error", failed);
    video.pause();
    video.currentTime = t;
  });
}
