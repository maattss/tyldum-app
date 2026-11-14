/**
 * What the app did last, kept on the phone so a crash can be told about afterwards. On
 * 2026-10-23 the whole app went black while finishing a workout on the iPhone and had to
 * be opened again; nothing reached Vercel, as nothing failed on the server. This is what
 * Mats copies and pastes back next time.
 *
 * Two kinds of crash are caught:
 * - an error in the page (thrown while drawing, or left uncaught): noted with its stack;
 * - Safari's own process dying (memory, a WebKit bug), which no script sees: the app
 *   notes when it is in view and when it leaves, so a start after a run that never left
 *   means the last one ended in view, without being closed.
 *
 * In localStorage, the last few hundred lines; nothing leaves the phone unless copied.
 */

const KEY = "tyldum-crash-log";
/** Whether the app is in view now ("running") or left properly ("left"). */
const STATE_KEY = "tyldum-run-state";
const MAX_LINES = 300;

export type Line = { at: string; event: string; details?: Record<string, unknown> };

/**
 * The events that are a crash, not just a step on the way to one. A promise rejected
 * without a handler is noted, but is no crash: the page goes on.
 */
const ERROR_EVENTS = new Set([
  "uncaught error",
  "react error",
  "route error",
  "react uncaught error",
]);

function load(): Line[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Line[];
  } catch {
    return [];
  }
}

/** Note an event, with what helps tell what went wrong. */
export function noteEvent(event: string, details?: Record<string, unknown>): void {
  const line: Line = { at: new Date().toISOString(), event, ...(details && { details }) };

  try {
    localStorage.setItem(KEY, JSON.stringify([...load(), line].slice(-MAX_LINES)));
  } catch {
    // Private mode or a full store: the log is a help, not a requirement.
  }
}

/** An error as a line's details: its name, message and the top of its stack. */
export function errorDetails(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack?.split("\n").slice(0, 12).join("\n"),
    };
  }

  return { value: String(error) };
}

/** A React error with the components it was thrown in, as React reports it. */
export function noteReactError(kind: string, error: unknown, componentStack?: string): void {
  // In place of React's own report, which these handlers replace.
  console.error(error);
  noteEvent(kind, {
    ...errorDetails(error),
    ...(componentStack && {
      components: componentStack.trim().split("\n").slice(0, 12).join("\n"),
    }),
  });
}

function setRunState(state: "running" | "left"): void {
  try {
    localStorage.setItem(STATE_KEY, state);
  } catch {
    // As above.
  }
}

/**
 * The app loading itself again (a new deploy, stale code): left, not crashed. Noted by
 * the caller, as Safari may tell nothing: seen 2026-11-08, a reload while the start
 * waited on the new deploy fired no "hidden" and left the run "running", so the next
 * start read it as a crash.
 */
export function noteLeaving(): void {
  setRunState("left");
}

/** The last crash, if the previous run ended in one; read once, at start-up. */
export type PreviousCrash = { kind: "error" | "ended" } | null;

let previous: PreviousCrash = null;

/**
 * How the last run ended, from what it noted (since its "start") and whether it was
 * still in view: an error it noted, or no error but never leaving.
 */
export function lastRunCrash(lines: readonly Line[], runState: string | null): PreviousCrash {
  const lastRun = lines.slice(lines.findLastIndex((line) => line.event === "start") + 1);

  if (lastRun.some((line) => ERROR_EVENTS.has(line.event))) {
    return { kind: "error" };
  }

  return runState === "running" ? { kind: "ended" } : null;
}

export function previousCrash(): PreviousCrash {
  return previous;
}

/**
 * Start noting: errors nobody caught, the app coming into view and leaving it, and
 * whether the last run crashed. Called once, before React starts.
 */
export function watchCrashes(): void {
  let state: string | null = null;

  try {
    state = localStorage.getItem(STATE_KEY);
  } catch {
    // As above.
  }

  previous = lastRunCrash(load(), state);

  if (previous?.kind === "ended") {
    // In view and never left: Safari's process ended under it.
    noteEvent("previous run ended in view, without leaving");
  }

  // iOS can start the app out of view (seen 2026-11-01: "start", then "visible" two
  // seconds later). A run that starts hidden and is never shown fires no "hidden", so
  // marking it running would read as a crash at the next start.
  const visible = document.visibilityState === "visible";

  noteEvent("start", { path: location.pathname, visible, memory: memory() });
  setRunState(visible ? "running" : "left");

  window.addEventListener("error", (event) =>
    noteEvent("uncaught error", {
      ...errorDetails(event.error ?? event.message),
      source: `${event.filename}:${event.lineno}:${event.colno}`,
    }),
  );
  window.addEventListener("unhandledrejection", (event) =>
    noteEvent("unhandled rejection", errorDetails(event.reason)),
  );
  document.addEventListener("visibilitychange", () => {
    const hidden = document.visibilityState === "hidden";

    noteEvent(hidden ? "hidden" : "visible", { path: location.pathname });
    setRunState(hidden ? "left" : "running");
  });
  // A reload or a link away: left, not crashed.
  window.addEventListener("pagehide", () => setRunState("left"));
}

/** The JavaScript heap in megabytes, where the browser tells (not Safari). */
function memory(): number | undefined {
  const heap = (performance as { memory?: { usedJSHeapSize: number } }).memory;

  return heap ? Math.round(heap.usedJSHeapSize / 1_000_000) : undefined;
}

/** The log as text to paste: the phone and browser, then the lines, oldest first. */
export function crashLogText(): string {
  const lines = load().map(
    ({ at, event, details }) =>
      `${at.slice(5, 23)} ${event}${details ? ` ${JSON.stringify(details)}` : ""}`,
  );

  return [
    `tyldum.app diagnostics, ${new Date().toISOString()}`,
    navigator.userAgent,
    `screen ${screen.width}x${screen.height} @${window.devicePixelRatio}`,
    `standalone: ${matchMedia("(display-mode: standalone)").matches}`,
    "",
    ...(lines.length > 0 ? lines : ["(nothing logged yet)"]),
  ].join("\n");
}

export function clearCrashLog(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // As above.
  }
}

/** Copy the log; cleared once copied, so the next copy holds only what came after. */
export async function copyCrashLog(): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(crashLogText());
    clearCrashLog();
    noteEvent("log copied");
    return true;
  } catch {
    return false;
  }
}
