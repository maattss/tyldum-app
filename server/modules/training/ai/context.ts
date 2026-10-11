import type { CheckIn } from "../repositories/check-ins.js";
import type { ProgramTree, SessionTree } from "../repositories/programs.js";

type RecentWorkout = {
  label: string;
  name: string;
  performedOn: string;
  state: string;
  perceivedExertion: number | null;
  sets: { exercise: string; reps: number | null; weightKg: number | null }[];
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
  latestCheckIn: CheckIn | null,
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

  if (latestCheckIn) {
    history.push(
      `Check-in for the week of ${latestCheckIn.weekStart}: fatigue ${latestCheckIn.fatigueLevel}/10` +
        (latestCheckIn.sleepQuality ? `, sleep ${latestCheckIn.sleepQuality}/10` : "") +
        (latestCheckIn.availableDays !== null
          ? `, ${latestCheckIn.availableDays} sessions possible next week`
          : "") +
        (latestCheckIn.notes ? ` — "${latestCheckIn.notes}"` : ""),
    );
  }

  for (const workout of recent) {
    const byExercise = new Map<string, string[]>();

    for (const set of workout.sets) {
      const text =
        set.weightKg !== null
          ? `${set.weightKg} kg × ${set.reps ?? "?"}`
          : set.reps !== null
            ? `${set.reps} reps`
            : "done";
      byExercise.set(set.exercise, [...(byExercise.get(set.exercise) ?? []), text]);
    }

    history.push(
      `${workout.performedOn} ${workout.label} ${workout.name} [${workout.state}]` +
        (workout.perceivedExertion ? `, RPE ${workout.perceivedExertion}/10` : "") +
        [...byExercise]
          .map(([exercise, sets]) => `\n    - ${exercise}: ${sets.join(", ")}`)
          .join(""),
    );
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
