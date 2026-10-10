import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vite-plus/test";
import {
  equipmentName,
  exerciseName,
  muscleGroupName,
  NORWEGIAN,
} from "../../../src/modules/training/domain/exercise-names.js";

/** The library as the migrations insert it, so an exercise added there without a name here fails. */
const migrations = new URL("../../db/migrations/", import.meta.url);
const library = readdirSync(migrations)
  .filter((file) => file.includes("training_exercise_library"))
  .map((file) => readFileSync(new URL(file, migrations), "utf8"))
  .join("\n");
const rows = [
  ...library.matchAll(/^ {2}\('((?:[^']|'')*)', '\w+', (?:NULL|'(?:[^']|'')*'), (.*)\)[,;]$/gm),
];
const arrays = (text: string) => [...text.matchAll(/ARRAY\[([^\]]*)\]|'\{\}'::text\[\]/g)];
const quoted = (text = "") => [...text.matchAll(/'([^']*)'/g)].map((match) => match[1]!);

describe("Norwegian exercise names", () => {
  test("cover every built-in exercise, muscle group and piece of equipment", () => {
    expect(rows).toHaveLength(63);

    for (const [, name, rest] of rows) {
      const [muscles, equipment] = arrays(rest!);

      expect(NORWEGIAN.exercises, name).toHaveProperty([name!.toLowerCase()]);

      for (const group of quoted(muscles?.[1])) {
        expect(NORWEGIAN.muscleGroups, group).toHaveProperty([group]);
      }

      for (const item of quoted(equipment?.[1])) {
        expect(NORWEGIAN.equipment, item).toHaveProperty([item]);
      }
    }
  });

  test("translate the library and leave the user's own names alone", () => {
    expect(exerciseName("Back Squat", "no")).toBe("Knebøy");
    expect(exerciseName("back squat", "no")).toBe("Knebøy");
    expect(exerciseName("Back Squat", "en")).toBe("Back Squat");
    expect(exerciseName("Sled Push", "no")).toBe("Sled Push");
    expect(muscleGroupName("quads", "no")).toBe("forsiden av lår");
    expect(equipmentName("barbell", "no")).toBe("vektstang");
  });
});
