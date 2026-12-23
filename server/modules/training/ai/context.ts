import { addDays, type IsoDate } from "../../../../src/modules/training/domain/dates.js";
import { paceOf } from "../../../../src/modules/training/domain/runs.js";
import type { ProgramTree, SessionTree } from "../repositories/programs.js";
import type { TrainingProgress, WorkoutDetail } from "../repositories/workouts.js";

type RecentWorkout = {
  label: string;
  name: string;
  performedOn: string;
  state: string;
  perceivedExertion: number | null;
  rating: number | null;
  notes: string | null;
  /** Started and finished, for how long it took. */
  createdAt?: Date;
  completedAt?: Date | null;
  sets: {
    exercise: string;
    reps: number | null;
    weightKg: number | null;
    durationSeconds: number | null;
    distanceMeters: number | null;
    rpe: number | null;
    notes: string | null;
  }[];
};

/**
 * The program as plain text for the coach's prompt: what it is, the current phase's
 * sessions in full, which is next, and what has been done lately. Pure, so the wording
 * can be tested without a database.
 */
export function describeProgram(
  tree: ProgramTree,
  next: SessionTree | undefined,
  recent: RecentWorkout[],
) {
  const phase = tree.phases.find((candidate) => candidate.id === tree.currentPhaseId);
  const programSummary = [
    `Name: ${tree.name}`,
    `Goal: ${tree.goalType.replace(/_/g, " ")}`,
    tree.description ? `About: ${tree.description}` : null,
    `Runs ${tree.startsOn}${tree.endsOn ? ` to ${tree.endsOn}` : ""}`,
    phase
      ? `Current phase: ${phase.name} (from ${phase.startsOn})${phase.focus ? ` — ${phase.focus}` : ""}`
      : null,
    next ? `Next session: ${next.label}` : null,
  ]
    .filter(Boolean)
    .join("\n");
  const sessions = phase?.sessions.map(describeSession).join("\n") ?? "No sessions.";
  const history: string[] = [];

  for (const workout of recent) {
    history.push(describeDone(workout));
  }

  return {
    programSummary,
    sessions,
    recentHistory: history.length > 0 ? history.join("\n") : "Nothing logged yet.",
  };
}

function describeSession(session: SessionTree): string {
  const lines = [`  ${session.label} — ${session.name}${session.optional ? " (optional)" : ""}`];

  for (const prescription of session.exercises) {
    const parts = [prescription.exercise.name];

    if (prescription.targetSets) {
      parts.push(`${prescription.targetSets}x${prescription.targetReps ?? "?"}`);
    }

    if (prescription.targetWeightKg !== null) {
      parts.push(`from ${prescription.targetWeightKg} kg`);
    }

    if (prescription.targetDurationSeconds) {
      parts.push(`${prescription.targetDurationSeconds} s`);
    }

    if (prescription.targetRpe !== null) {
      parts.push(`RPE ${prescription.targetRpe}`);
    }

    if (prescription.restSeconds !== null) {
      parts.push(`rest ${prescription.restSeconds} s`);
    }

    if (prescription.incrementKg !== 2.5) {
      parts.push(`+${prescription.incrementKg} kg steps`);
    }

    if (prescription.superset) {
      parts.push(`superset ${prescription.superset}`);
    }

    if (prescription.notes) {
      parts.push(`(${prescription.notes})`);
    }

    lines.push(`    - ${parts.join(" ")}`);
  }

  return lines.join("\n");
}

/** "15 min", "12:30 min" or "40 s", from seconds. */
function describeTime(seconds: number): string {
  if (seconds < 60) {
    return `${seconds} s`;
  }

  const rest = Math.round(seconds % 60);

  return `${Math.floor(seconds / 60)}${rest > 0 ? `:${String(rest).padStart(2, "0")}` : ""} min`;
}

/** "5:21 min/km", from seconds a kilometre. */
function describePace(pace: number): string {
  return `${Math.floor(pace / 60)}:${String(pace % 60).padStart(2, "0")} min/km`;
}

type DoneSet = {
  reps: number | null;
  weightKg: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
};

/**
 * What a set was, as it was logged: "100 kg × 8", "12 reps", a hold's "40 s", or a run's
 * "15 min, 2.8 km (5:21 min/km)".
 */
function describeSet(set: DoneSet): string {
  const pace = paceOf(set);
  const measured = [
    set.durationSeconds ? describeTime(set.durationSeconds) : null,
    set.distanceMeters
      ? `${Math.round(set.distanceMeters / 10) / 100} km${pace === null ? "" : ` (${describePace(pace)})`}`
      : null,
  ].filter(Boolean);

  if (set.weightKg !== null) {
    return `${set.weightKg} kg × ${measured.length > 0 && set.reps === null ? measured.join(", ") : (set.reps ?? "?")}`;
  }

  if (set.reps !== null) {
    return `${set.reps} reps`;
  }

  return measured.length > 0 ? measured.join(", ") : "done";
}

/**
 * The workout the user has open, for the coach mid-session: each exercise with its
 * targets, today's suggested weight, the sets logged so far, and where they are.
 */
export function describeWorkout(workout: WorkoutDetail): string {
  const current =
    workout.state === "in_progress"
      ? workout.exercises.find(
          (entry) => entry.target !== null && entry.sets.length < (entry.target.targetSets ?? 1),
        )
      : undefined;
  const lines = [
    `${workout.label} ${workout.name}, ${workout.performedOn}` +
      (workout.changedForToday ? " (changed for today only)" : ""),
  ];

  for (const entry of workout.exercises) {
    const target = entry.target;
    const parts = [entry.exercise.name];

    if (target?.targetSets) {
      parts.push(`${target.targetSets}x${target.targetReps ?? "?"}`);
    }

    if (target?.targetDurationSeconds) {
      parts.push(describeTime(target.targetDurationSeconds));
    }

    if (entry.suggestion?.weightKg != null) {
      parts.push(`today ${entry.suggestion.weightKg} kg`);
    }

    if (target === null) {
      parts.push("(not planned, added today)");
    }

    const done = entry.sets.map(describeSet);

    lines.push(
      `  - ${parts.join(" ")}: ${done.length > 0 ? `logged ${done.join(", ")}` : "nothing logged"}` +
        (entry === current ? "  <- doing now" : ""),
    );
  }

  return lines.join("\n");
}

/**
 * A workout done, in a few lines: its sets per exercise (with RPE and notes where given)
 * and how it felt. For the coach's recent training, and for its memory.
 */
export function describeDone(workout: RecentWorkout): string {
  const byExercise = new Map<string, string[]>();

  for (const set of workout.sets) {
    const text =
      describeSet(set) +
      (set.rpe !== null ? ` @${set.rpe}` : "") +
      (set.notes ? ` ("${set.notes}")` : "");
    byExercise.set(set.exercise, [...(byExercise.get(set.exercise) ?? []), text]);
  }

  const minutes = duration(workout);
  const felt = [
    minutes !== null ? `took ${minutes} min` : null,
    workout.rating ? `went ${workout.rating}/6 (6 is great)` : null,
    workout.perceivedExertion ? `effort ${workout.perceivedExertion}/10` : null,
    workout.notes ? `notes: "${workout.notes}"` : null,
  ].filter(Boolean);

  return (
    `${workout.performedOn} ${workout.label} ${workout.name} [${workout.state}]` +
    (felt.length > 0 ? `, ${felt.join(", ")}` : "") +
    [...byExercise].map(([exercise, sets]) => `\n    - ${exercise}: ${sets.join(", ")}`).join("")
  );
}

/**
 * Minutes from start to finish, or null when it says nothing: a workout opened again
 * later, or finished hours after the last set, would read as a very long session.
 */
function duration({ createdAt, completedAt }: Pick<RecentWorkout, "createdAt" | "completedAt">) {
  if (!createdAt || !completedAt) {
    return null;
  }

  const minutes = Math.round((completedAt.getTime() - createdAt.getTime()) / 60_000);

  return minutes >= 5 && minutes <= 240 ? minutes : null;
}

/** How many of the latest runs of each kind the coach sees. */
const RUNS_SHOWN = 4;

/**
 * Progress for the coach, one line per lift (the latest best set, its trend) and per kind
 * of run (the latest few, with their pace).
 */
export function describeProgress({ lifts, runs }: TrainingProgress): string {
  if (lifts.length === 0 && runs.length === 0) {
    return "Not enough logged yet.";
  }

  return [
    ...lifts.map((lift) => {
      const first = lift.points[0]!;
      const last = lift.points[lift.points.length - 1]!;
      const trend =
        lift.trend.kind === "stalled"
          ? `stalled, no new best since ${lift.trend.since}`
          : lift.trend.kind === "falling"
            ? `falling since ${lift.trend.since}`
            : lift.trend.kind === "rising"
              ? "rising"
              : "too early to say";

      return (
        `- ${lift.name}: latest best ${last.top.weightKg} kg × ${last.top.reps} (${last.date}), ` +
        `estimated 1RM ${first.estimate} → ${last.estimate} kg over ${lift.points.length} workouts; ${trend}`
      );
    }),
    ...runs.map(
      (run) =>
        `- ${run.name}: ${run.points
          .slice(-RUNS_SHOWN)
          .map((point) => `${point.date} ${describeSet({ reps: null, weightKg: null, ...point })}`)
          .join("; ")}`,
    ),
  ].join("\n");
}

/**
 * The session the user is about to start, for the coach before it: its exercises as the
 * program has them, with the weight the logger will suggest today for each.
 */
export function describeAhead(session: SessionTree, weights: Record<number, number | null>) {
  const lines = describeSession(session).split("\n");

  return [
    lines[0]!.trim(),
    ...session.exercises.map((prescription, index) => {
      const weight = weights[prescription.id];

      return `${lines[index + 1]}${weight != null ? `; today ${weight} kg by the progression rule` : ""}`;
    }),
  ].join("\n");
}

/** How far back the coach looks for what was planned but not done. */
export const COVERAGE_DAYS = 28;

type DoneWorkout = {
  sessionId: number | null;
  performedOn: string;
  state: string;
  sets: { exercise: string }[];
};

/**
 * What the program asks for that has not been getting done, for the coach: how often each
 * session of the phase was done lately (an optional one, like the run, is easily left),
 * what was left out the last time each was done, and the exercises not done at all. So
 * a skipped exercise is carried to a later session instead of being forgotten. Pure.
 */
export function describeCoverage(
  sessions: SessionTree[],
  workouts: DoneWorkout[],
  on: IsoDate,
): string {
  const since = addDays(on, -COVERAGE_DAYS);
  const done = workouts
    .filter((workout) => workout.state === "completed" && workout.performedOn <= on)
    .sort((a, b) => b.performedOn.localeCompare(a.performedOn));
  const recent = done.filter((workout) => workout.performedOn > since);
  const doneRecently = new Set(
    recent.flatMap((workout) => workout.sets.map((set) => set.exercise)),
  );
  const lines = [`Sessions of the phase, ${addDays(since, 1)} to ${on}:`];
  const leftOut: string[] = [];

  for (const session of sessions) {
    const times = recent.filter((workout) => workout.sessionId === session.id).length;
    const last = done.find((workout) => workout.sessionId === session.id);
    const name = `${session.label} ${session.name}${session.optional ? " (optional)" : ""}`;

    lines.push(
      `- ${name}: ${times === 0 ? "not done" : `${times} ${times === 1 ? "time" : "times"}`}` +
        (last ? `, last ${last.performedOn}` : ", never done"),
    );

    if (last) {
      const logged = new Set(last.sets.map((set) => set.exercise));
      const missing = session.exercises
        .map((prescription) => prescription.exercise.name)
        .filter((exercise) => !logged.has(exercise));

      if (missing.length > 0) {
        leftOut.push(`- ${session.label} on ${last.performedOn}: ${missing.join(", ")}`);
      }
    }
  }

  const planned = [
    ...new Set(sessions.flatMap((session) => session.exercises.map((p) => p.exercise.name))),
  ];
  const notDone = planned.filter((exercise) => !doneRecently.has(exercise));

  lines.push("", "Planned but left out the last time each session was done:");
  lines.push(...(leftOut.length > 0 ? leftOut : ["- Nothing."]));
  lines.push("", `Planned exercises not done at all since ${addDays(since, 1)}:`);
  lines.push(notDone.length > 0 ? `- ${notDone.join(", ")}` : "- None.");

  return lines.join("\n");
}
