import { addDays, type IsoDate } from "./dates.js";

/**
 * Which session comes next in a rotation, and when to warn before starting it.
 *
 * A program is a rotation, not a calendar: sessions A and B (and C, when there is time)
 * follow each other whatever the day, so a missed day moves nothing. Pure, so the rules
 * are tested without a database.
 */

type Phase = { startsOn: IsoDate };
type Session = { id: number; position: number; optional: boolean };

/** The phase the calendar is in: the last one that has started, else the first. */
export function currentPhase<P extends Phase>(phases: P[], today: IsoDate): P | undefined {
  const sorted = [...phases].sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  const started = sorted.filter((phase) => phase.startsOn <= today);

  // Indexing rather than .at(): Vercel type-checks the function against an older lib.
  return started[started.length - 1] ?? sorted[0];
}

/**
 * The next session of the rotation: the required session after the last required one
 * done, round again after the last. Optional sessions (C) sit outside the rotation, so
 * doing one does not move it on. With nothing done yet, the first.
 */
export function nextSession<S extends Session>(
  sessions: S[],
  lastRequiredSessionId: number | null,
): S | undefined {
  const required = sessions
    .filter((session) => !session.optional)
    .sort((a, b) => a.position - b.position);
  const index = required.findIndex((session) => session.id === lastRequiredSessionId);

  return index === -1 ? required[0] : required[(index + 1) % required.length];
}

/**
 * The last workout, if it was yesterday: back-to-back days are when the second session
 * suffers (tired legs after A cost reps on B's split squats twice), so the page says so.
 */
export function trainedYesterday<W extends { performedOn: IsoDate }>(
  last: W | null,
  today: IsoDate,
): W | null {
  return last !== null && last.performedOn === addDays(today, -1) ? last : null;
}
