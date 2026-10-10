import { describe, expect, test } from "vite-plus/test";
import { suggestWeight, topReps } from "./progression.js";
import { currentPhase, nextSession, trainedYesterday } from "./rotation.js";

const a = { id: 1, position: 1, optional: false };
const b = { id: 2, position: 2, optional: false };
const c = { id: 3, position: 3, optional: true };

describe("nextSession", () => {
  test("starts with the first and alternates A, B, A", () => {
    expect(nextSession([a, b, c], null)).toBe(a);
    expect(nextSession([a, b, c], a.id)).toBe(b);
    expect(nextSession([a, b, c], b.id)).toBe(a);
  });

  test("goes round four sessions the same way", () => {
    const sessions = [1, 2, 3, 4].map((id) => ({ id, position: id, optional: false }));

    expect([null, 1, 2, 3, 4].map((last) => nextSession(sessions, last)?.id)).toEqual([
      1, 2, 3, 4, 1,
    ]);
  });

  test("an optional session never comes up by itself", () => {
    expect(nextSession([c], null)).toBeUndefined();
  });
});

describe("currentPhase", () => {
  const phases = [
    { name: "Volum", startsOn: "2026-10-20" },
    { name: "Tung", startsOn: "2026-12-01" },
    { name: "Overgang", startsOn: "2027-03-01" },
  ];

  test("is the last phase that has started", () => {
    expect(currentPhase(phases, "2026-11-15")?.name).toBe("Volum");
    expect(currentPhase(phases, "2026-12-01")?.name).toBe("Tung");
    expect(currentPhase(phases, "2027-06-01")?.name).toBe("Overgang");
  });

  test("is the first before any has started", () => {
    expect(currentPhase(phases, "2026-10-10")?.name).toBe("Volum");
  });
});

describe("trainedYesterday", () => {
  test("is the last workout only when it was the day before", () => {
    expect(trainedYesterday({ performedOn: "2026-10-05" }, "2026-10-06")).not.toBeNull();
    expect(trainedYesterday({ performedOn: "2026-10-04" }, "2026-10-06")).toBeNull();
    expect(trainedYesterday(null, "2026-10-06")).toBeNull();
  });
});

describe("progression", () => {
  const squat = { targetSets: 3, targetReps: "6", targetWeightKg: 80, incrementKg: 2.5 };

  test("reads the top of a rep range", () => {
    expect(topReps("6")).toBe(6);
    expect(topReps("6-8")).toBe(8);
    expect(topReps("8–10")).toBe(10);
    expect(topReps("AMRAP")).toBeNull();
    expect(topReps(null)).toBeNull();
  });

  test("starts at the program's weight", () => {
    expect(suggestWeight(squat, [])).toEqual({ weightKg: 80, reason: "start" });
  });

  test("a set logged without reps proves nothing, so the program's weight stands", () => {
    const facePull = { targetSets: 3, targetReps: "10", targetWeightKg: 28, incrementKg: 1.25 };

    expect(suggestWeight(facePull, [{ reps: null, weightKg: 25 }])).toEqual({
      weightKg: 28,
      reason: "start",
    });
  });

  test("adds the increment once every set made every rep", () => {
    const last = [6, 6, 6].map((reps) => ({ reps, weightKg: 77.5 }));

    expect(suggestWeight(squat, last)).toEqual({ weightKg: 80, reason: "increase" });
  });

  test("holds the weight while a set falls short", () => {
    const last = [6, 6, 5].map((reps) => ({ reps, weightKg: 77.5 }));

    expect(suggestWeight(squat, last)).toEqual({ weightKg: 77.5, reason: "repeat" });
  });

  test("a range needs its top: 70 kg 8-7-6 on 3 × 6-8 stays at 70", () => {
    const bench = { targetSets: 3, targetReps: "6-8", targetWeightKg: 65, incrementKg: 2.5 };

    expect(
      suggestWeight(
        bench,
        [8, 7, 6].map((reps) => ({ reps, weightKg: 70 })),
      ),
    ).toEqual({
      weightKg: 70,
      reason: "repeat",
    });
    expect(
      suggestWeight(
        bench,
        [8, 8, 8].map((reps) => ({ reps, weightKg: 65 })),
      ),
    ).toEqual({
      weightKg: 67.5,
      reason: "increase",
    });
  });

  test("ignores a lighter back-off set when judging the working weight", () => {
    const press = { targetSets: 2, targetReps: "8", targetWeightKg: 22.5, incrementKg: 2.5 };
    const last = [
      { reps: 8, weightKg: 22.5 },
      { reps: 8, weightKg: 22.5 },
      { reps: 10, weightKg: 20 },
    ];

    expect(suggestWeight(press, last)).toEqual({ weightKg: 25, reason: "increase" });
  });
});
