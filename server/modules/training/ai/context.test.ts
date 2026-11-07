import { describe, expect, test } from "vite-plus/test";
import type { SessionTree } from "../repositories/programs.js";
import { describeCoverage } from "./context.js";

const session = (id: number, label: string, names: string[], optional = false) =>
  ({
    id,
    label,
    name: `Økt ${label}`,
    optional,
    exercises: names.map((name) => ({ exercise: { name } })),
  }) as unknown as SessionTree;

const sessions = [
  session(1, "U1", ["Back Squat", "Leg Curls", "Pallof Press"]),
  session(2, "O1", ["Bench Press", "Face Pulls"]),
  session(3, "K", ["Easy Run", "Dead Bug"], true),
];

const workout = (
  sessionId: number,
  performedOn: string,
  exercises: string[],
  state = "completed",
) => ({
  sessionId,
  performedOn,
  state,
  sets: exercises.map((exercise) => ({ exercise })),
});

describe("what was planned but not done", () => {
  test("counts each session, lists what was left out and what was not done at all", () => {
    const text = describeCoverage(
      sessions,
      [
        workout(3, "2026-09-20", ["Easy Run", "Dead Bug"]),
        workout(1, "2026-10-20", ["Back Squat", "Leg Curls", "Pallof Press"]),
        workout(2, "2026-10-28", ["Bench Press", "Face Pulls"]),
        workout(1, "2026-11-05", ["Back Squat"]),
        // Skipped, and after the day asked about: neither counts.
        workout(2, "2026-11-06", [], "skipped"),
        workout(2, "2026-11-08", ["Bench Press"]),
      ],
      "2026-11-07",
    );

    expect(text).toContain("2026-10-11 to 2026-11-07");
    expect(text).toContain("- U1 Økt U1: 2 times, last 2026-11-05");
    expect(text).toContain("- O1 Økt O1: 1 time, last 2026-10-28");
    expect(text).toContain("- K Økt K (optional): not done, last 2026-09-20");
    expect(text).toContain("- U1 on 2026-11-05: Leg Curls, Pallof Press");
    expect(text).not.toContain("O1 on");
    expect(text).toContain("- Easy Run, Dead Bug");
  });

  test("says so when nothing is missing or a session was never done", () => {
    const text = describeCoverage(
      sessions.slice(0, 1),
      [workout(1, "2026-11-05", ["Back Squat", "Leg Curls", "Pallof Press"])],
      "2026-11-07",
    );

    expect(text).toContain("- Nothing.");
    expect(text).toContain("- None.");
    expect(describeCoverage(sessions, [], "2026-11-07")).toContain("not done, never done");
  });
});
