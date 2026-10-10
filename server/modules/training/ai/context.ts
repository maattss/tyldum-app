import { weekStartDate } from "../../../../src/modules/training/domain/dates.js";
import type { CheckIn } from "../repositories/check-ins.js";
import type { ProgramTree } from "../repositories/programs.js";

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type Week = ProgramTree["weeks"][number];

/**
 * The program as plain text for the coach's prompt: what it is, this week in full, and
 * what has been done lately. Pure, so the wording can be tested without a database.
 */
export function describeProgram(tree: ProgramTree, latestCheckIn: CheckIn | null) {
  const current = tree.weeks.find((week) => week.weekNumber === tree.currentWeek);
  const programSummary = [
    `Name: ${tree.name}`,
    `Goal: ${tree.goalType.replace(/_/g, " ")}`,
    `${tree.totalWeeks} weeks, ${tree.daysPerWeek} days/week`,
    `Week ${tree.currentWeek} of ${tree.totalWeeks} (starts ${weekStartDate(tree.startDate, tree.currentWeek)})`,
    `Weeks present: ${tree.weeks.map((week) => week.weekNumber).join(", ")}`,
  ].join("\n");

  const history: string[] = [];

  if (latestCheckIn) {
    history.push(
      `Last check-in: fatigue ${latestCheckIn.fatigueLevel}/10` +
        (latestCheckIn.sleepQuality ? `, sleep ${latestCheckIn.sleepQuality}/10` : "") +
        (latestCheckIn.availableDays !== null
          ? `, ${latestCheckIn.availableDays} days available`
          : "") +
        (latestCheckIn.notes ? ` — "${latestCheckIn.notes}"` : ""),
    );
  }

  const completed = tree.weeks
    .flatMap((week) =>
      week.workouts
        .filter((workout) => workout.status === "completed")
        .map((workout) => ({ week: week.weekNumber, workout })),
    )
    .slice(-8);

  for (const { week, workout } of completed) {
    const sets = workout.exercises.reduce((sum, exercise) => sum + exercise.loggedSets, 0);

    history.push(
      `Week ${week} ${workout.name}: completed, ${sets} sets logged` +
        (workout.perceivedExertion ? `, RPE ${workout.perceivedExertion}/10` : ""),
    );
  }

  return {
    programSummary,
    currentWeek: current ? describeWeek(current) : "No workouts planned for this week.",
    recentHistory: history.length > 0 ? history.join("\n") : "Nothing logged yet.",
  };
}

function describeWeek(week: Week): string {
  const lines = [`Week ${week.weekNumber}${week.isDeload ? " (deload)" : ""}:`];

  if (week.workouts.length === 0) {
    lines.push("  (no workouts)");
  }

  for (const workout of week.workouts) {
    const day = DAY_NAMES[workout.dayOfWeek - 1] ?? `Day ${workout.dayOfWeek}`;

    lines.push(`  ${day} — ${workout.name} [${workout.status}]`);

    for (const prescription of workout.exercises) {
      const parts = [prescription.exercise.name];

      if (prescription.targetSets) {
        parts.push(`${prescription.targetSets}x${prescription.targetReps ?? "?"}`);
      }

      if (prescription.targetWeightKg) {
        parts.push(`${prescription.targetWeightKg} kg`);
      }

      if (prescription.targetRpe) {
        parts.push(`RPE ${prescription.targetRpe}`);
      }

      if (prescription.targetDurationSeconds) {
        parts.push(`${Math.round(prescription.targetDurationSeconds / 60)} min`);
      }

      if (prescription.targetDistanceMeters) {
        parts.push(`${prescription.targetDistanceMeters} m`);
      }

      lines.push(`    - ${parts.join(" ")}`);
    }
  }

  return lines.join("\n");
}
