import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vite-plus/test";
import {
  animationId,
  exerciseCues,
  GUIDED,
  hasGuide,
} from "../../../src/modules/training/domain/exercise-guide.js";
import { NORWEGIAN } from "../../../src/modules/training/domain/exercise-names.js";

/** The library as the migrations insert it: each exercise's name and modality. */
const migrations = new URL("../../db/migrations/", import.meta.url);
const library = [
  ...readdirSync(migrations)
    .filter((file) => file.includes("training_exercise_library"))
    .map((file) => readFileSync(new URL(file, migrations), "utf8"))
    .join("\n")
    .matchAll(/^ {2}\('((?:[^']|'')*)', '(\w+)',/gm),
].map(([, name, modality]) => ({ name: name!, modality: modality! }));

describe("how an exercise is done", () => {
  test("every strength and mobility exercise in the library has an animation or cues", () => {
    const shown = library.filter((exercise) => exercise.modality !== "cardio");

    expect(shown.length).toBeGreaterThan(40);

    for (const { name } of shown) {
      expect(hasGuide(name), name).toBe(true);
    }
  });

  test("names only exercises in the library, each once", () => {
    const names = [...GUIDED.animations, ...GUIDED.cues];

    expect(new Set(names).size).toBe(names.length);

    for (const name of names) {
      expect(NORWEGIAN.exercises, name).toHaveProperty([name]);
    }
  });

  test("matches names as the library writes them, and gives cues in both languages", () => {
    expect(animationId("Back Squat")).toBe(animationId("back squat"));
    expect(animationId("Easy Run")).toBeUndefined();
    expect(exerciseCues("Bird Dog", "no")?.[0]).toMatch(/alle fire/);
    expect(exerciseCues("Bird Dog", "en")).toHaveLength(exerciseCues("Bird Dog", "no")!.length);
  });
});
