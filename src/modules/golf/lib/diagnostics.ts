/**
 * What happened while videos were added, read and played, kept on the phone so it can be
 * copied after something went wrong, even after a reload. The swing pages fail mostly in
 * Safari on an iPhone, which no test here runs; this is what Mats pastes back.
 *
 * In localStorage, the last few hundred lines; nothing leaves the phone unless copied.
 */

const KEY = "tyldum-golf-diagnostics";
const MAX_LINES = 300;

type Line = { at: string; event: string; details?: Record<string, unknown> };

function load(): Line[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Line[];
  } catch {
    return [];
  }
}

/** Note an event, with numbers or words that help tell what went wrong. */
export function note(event: string, details?: Record<string, unknown>): void {
  const line: Line = { at: new Date().toISOString(), event, ...(details && { details }) };

  try {
    localStorage.setItem(KEY, JSON.stringify([...load(), line].slice(-MAX_LINES)));
  } catch {
    // Private mode or a full store: the log is a help, not a requirement.
  }
}

/** A video element's state, for a line: what it has loaded and whether it has failed. */
export function videoState(video: HTMLVideoElement): Record<string, unknown> {
  return {
    readyState: video.readyState,
    networkState: video.networkState,
    currentTime: Math.round(video.currentTime * 1000) / 1000,
    duration: Number.isFinite(video.duration) ? Math.round(video.duration * 100) / 100 : null,
    size: `${video.videoWidth}x${video.videoHeight}`,
    error: video.error ? `${video.error.code} ${video.error.message}` : null,
  };
}

/** The log as text to paste: the phone and browser, then the lines, oldest first. */
export function diagnosticsText(): string {
  const lines = load().map(
    ({ at, event, details }) =>
      `${at.slice(11, 23)} ${event}${details ? ` ${JSON.stringify(details)}` : ""}`,
  );

  return [
    `tyldum.app golf diagnostics, ${new Date().toISOString()}`,
    navigator.userAgent,
    `screen ${screen.width}x${screen.height} @${window.devicePixelRatio}`,
    `video elements on the page: ${document.querySelectorAll("video").length}`,
    "",
    ...(lines.length > 0 ? lines : ["(nothing logged yet)"]),
  ].join("\n");
}

export function clearDiagnostics(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // As above.
  }
}
