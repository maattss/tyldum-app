import type { ChatRole } from "./domain/kinds.js";
import type { PlannedExercise } from "./domain/plan.js";

/**
 * The coach's answer as it is written: POST /api/training/coach answers with one JSON
 * object per line, so the reply shows word by word instead of all at once after up to a
 * minute. Shared by the server, which writes the lines, and the page, which reads them.
 */

export type CoachMessage = { id: number; role: ChatRole; content: string; createdAt: string };

/** A change to one session, ready to accept, as the server has checked it. */
export type CoachProposal = {
  summary: string;
  sessionLabel: string;
  exercises: PlannedExercise[];
  sessionId: number;
  sessionName: string;
  /** The open workout, when the proposal is for its session: then it can change today only. */
  workoutId: number | null;
  /** The session asked about before starting it: it can start with the change. */
  ahead: boolean;
};

export type CoachEvent =
  /** More of the reply. */
  | { type: "text"; text: string }
  /** The reply is done and saved: the two messages as stored, and any proposal. */
  | { type: "done"; messages: CoachMessage[]; proposal: CoachProposal | null }
  /** The model failed; nothing was saved. */
  | { type: "error" };

/** One line of the answer. */
export function encodeCoachEvent(event: CoachEvent): string {
  return `${JSON.stringify(event)}\n`;
}

/** The events of an answer as they arrive, from its body. */
export async function* readCoachEvents(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<CoachEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffered = "";

  for (;;) {
    const { value, done } = await reader.read();

    // A character split between two chunks waits for the rest.
    buffered += done ? decoder.decode() : decoder.decode(value, { stream: true });

    const lines = buffered.split("\n");

    // The last piece is a line still arriving, unless the answer has ended.
    buffered = done ? "" : (lines.pop() ?? "");

    for (const line of lines) {
      if (line.trim() !== "") {
        yield JSON.parse(line) as CoachEvent;
      }
    }

    if (done) {
      return;
    }
  }
}
