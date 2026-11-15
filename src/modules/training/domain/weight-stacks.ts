/**
 * The weights Mats's gym's cable and machine stacks can be set to, from photos of them
 * (2026-11-07). A weight for an exercise on one of them is always one of these: the
 * progression rule moves to the next one up rather than adding a fixed increment, and a
 * weight from elsewhere (the program, the coach) is set to the nearest.
 */

/** The cable tower, per handle: 2.5 kg plates, then 3.75 kg ones from 17.5. */
const CABLE_TOWER = [
  2.5, 5, 7.5, 10, 12.5, 15, 17.5, 21.25, 25, 28.75, 32.5, 36.25, 40, 43.75, 47.5,
];

/** The lat pulldown: 7.5 kg steps to 50, then 10 kg ones to 130 (photo, 2026-11-08). */
const PULLDOWN = [5, 12.5, 20, 27.5, 35, 42.5, 50, 60, 70, 80, 90, 100, 110, 120, 130];

/** The station for rows: 5 kg, then 7 kg plates, each with or without the 2.5 kg add-on. */
const STATION = Array.from({ length: 20 }, (_, index) => 5 + 7 * index).flatMap((weight) => [
  weight,
  weight + 2.5,
]);

/**
 * Kettlebells, per hand: 4 kg steps from 8 (Mats, 2026-11-12). A kettlebell in each hand,
 * logged as the weight of one.
 */
const KETTLEBELLS = [8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48];

/** The leg curl: 5 kg steps to 25, then 7 kg ones to 95, no add-on (photo, 2026-11-15). */
const LEG_CURL = [5, 10, 15, 20, 25, 32, 39, 46, 53, 60, 67, 74, 81, 88, 95];

/** The leg press, and the leg extension, which has the same stack: 15 kg, then 10 kg plates to 195. */
const LEG_PRESS = Array.from({ length: 19 }, (_, index) => 15 + 10 * index);

export type WeightStack = { name: string; weights: number[] };

const STACKS = {
  cable: { name: "cable tower, per handle", weights: CABLE_TOWER },
  legCurl: { name: "leg curl", weights: LEG_CURL },
  kettlebells: { name: "kettlebells, one in each hand, per hand", weights: KETTLEBELLS },
  legPress: { name: "leg press and leg extension", weights: LEG_PRESS },
  pulldown: { name: "lat pulldown", weights: PULLDOWN },
  station: {
    name: "row station (with the 2.5 kg add-on)",
    weights: STATION,
  },
} satisfies Record<string, WeightStack>;

/** Which stack each exercise is done on, by its library name. */
const EXERCISE_STACKS: Record<string, keyof typeof STACKS> = {
  "Cable Crunch": "cable",
  "Cable Flyes": "cable",
  "Cable Woodchop": "cable",
  "Face Pulls": "cable",
  "Pallof Press": "cable",
  "Tricep Pushdowns": "cable",
  "Lat Pulldown": "pulldown",
  "Leg Curls": "legCurl",
  "Leg Extensions": "legPress",
  "Leg Press": "legPress",
  Lunges: "kettlebells",
  "Seated Cable Row": "station",
};

/** The stack (or set of kettlebells) an exercise is done on, or null for other free weights and bodyweight. */
export function stackFor(exerciseName: string): WeightStack | null {
  const stack = EXERCISE_STACKS[exerciseName];

  return stack ? STACKS[stack] : null;
}

/**
 * A weight set on a stack: the nearest (the lighter when halfway), the next one up from
 * it ("above"), or the heaviest not over it ("atMost"). Past either end, the end.
 */
export function onStack(
  weight: number,
  stack: WeightStack,
  mode: "nearest" | "above" | "atMost" = "nearest",
): number {
  const { weights } = stack;

  if (mode === "above") {
    return weights.find((candidate) => candidate > weight + 1e-9) ?? weights[weights.length - 1]!;
  }

  const atMost = [...weights].reverse().find((candidate) => candidate <= weight + 1e-9);

  if (mode === "atMost" || atMost === undefined) {
    return atMost ?? weights[0]!;
  }

  const above = weights.find((candidate) => candidate > atMost);

  return above !== undefined && above - weight < weight - atMost ? above : atMost;
}

/** The stacks and their exercises, for the coach's prompt. */
export function describeStacks(): string {
  return Object.entries(STACKS)
    .map(([id, stack]) => {
      const exercises = Object.entries(EXERCISE_STACKS)
        .filter(([, on]) => on === id)
        .map(([name]) => name);

      return `- ${stack.name} (${exercises.join(", ")}): ${stack.weights.join(", ")} kg`;
    })
    .join("\n");
}
