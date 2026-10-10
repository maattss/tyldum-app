import type { HistoryEntry, ProgramDefinition } from "./types.js";

/**
 * Mats's season program, A/B with an optional C and an evening session, until the golf
 * season ends on 19 October 2026. Written from his own description; the targets are the
 * next sessions he had planned (A: squat 80, RDL 82.5, face pull 28; B: bench 65 3 × 8,
 * split squat 40 in the Smith).
 *
 * The log is his, with two readings of it: "RDL 82.5 × 6" in a 3 × 6 program is taken as
 * three sets of six, and weights he did not give are left out rather than guessed.
 */

/** n sets of the same reps and weight. */
const sets = (count: number, reps: number, weightKg?: number) =>
  Array.from({ length: count }, () => ({ reps, weightKg }));

const history: HistoryEntry[] = [
  {
    session: "B",
    on: "2026-08-15",
    exercises: [
      { exercise: "Bench Press", sets: [{ weightKg: 70 }] },
      { exercise: "Dumbbell Shoulder Press", sets: [{ weightKg: 20 }] },
      { exercise: "Bulgarian Split Squat", sets: [{ weightKg: 12.5 }] },
    ],
    notes: "Hantler 12,5 kg × 2 på split squat. Reps ikke ført.",
  },
  {
    session: "A",
    on: "2026-08-22",
    exercises: [
      { exercise: "Back Squat", sets: sets(3, 6, 70) },
      { exercise: "Romanian Deadlift", sets: sets(3, 6, 80) },
      { exercise: "Lat Pulldown", sets: [{ reps: 10, weightKg: 61 }] },
      { exercise: "Seated Cable Row", sets: [{ reps: 10, weightKg: 61 }] },
    ],
    notes: "Knebøy RPE 7-8. Sittende roing tungt.",
  },
  {
    session: "B",
    on: "2026-09-08",
    exercises: [
      {
        exercise: "Bench Press",
        sets: [
          { reps: 8, weightKg: 70 },
          { reps: 7, weightKg: 70 },
          { reps: 6, weightKg: 70 },
        ],
      },
      {
        exercise: "Dumbbell Shoulder Press",
        sets: [
          { reps: 8, weightKg: 22.5 },
          { reps: 8, weightKg: 22.5 },
          { reps: 10, weightKg: 20 },
        ],
      },
      { exercise: "Face Pulls", sets: sets(3, 10, 26.25) },
      { exercise: "Bulgarian Split Squat", sets: sets(3, 8, 40) },
    ],
    notes: "Skulderpress: 25 kg var for tungt, så ett nedsett på 20 kg. Split squat i Smith.",
  },
  {
    session: "A",
    on: "2026-09-12",
    exercises: [
      { exercise: "Back Squat", sets: sets(3, 6, 75) },
      { exercise: "Romanian Deadlift", sets: sets(3, 6, 82.5) },
      { exercise: "Pull-ups", sets: sets(3, 6, 5) },
      { exercise: "Pallof Press", sets: [{ weightKg: 10 }] },
    ],
    notes: "Pallof press 10 kg, holdt.",
  },
  {
    session: "B",
    on: "2026-09-14",
    exercises: [{ exercise: "Bench Press", sets: sets(3, 6, 70) }],
    notes: "Ingen fremgang på benk fra 8. sep. Face pull ikke gjennomført.",
  },
  {
    session: "A",
    on: "2026-09-15",
    exercises: [
      { exercise: "Back Squat", sets: sets(3, 6, 75) },
      { exercise: "Romanian Deadlift", sets: sets(3, 6, 80) },
      { exercise: "Face Pulls", sets: [{ weightKg: 28 }] },
    ],
    notes: "RDL bevisst nedjustert. B dagen før.",
  },
  {
    session: "A",
    on: "2026-10-05",
    exercises: [
      { exercise: "Back Squat", sets: sets(3, 6, 77.5) },
      { exercise: "Romanian Deadlift", sets: sets(3, 6, 82.5) },
      { exercise: "Pull-ups", sets: sets(3, 6, 5) },
      { exercise: "Face Pulls", sets: [{ weightKg: 25 }] },
    ],
    notes: "Face pull 25 kg i supersett, tungt. Sittende roing og pallof press som planlagt.",
  },
  {
    session: "B",
    on: "2026-10-06",
    exercises: [
      { exercise: "Bench Press", sets: sets(3, 8, 65) },
      { exercise: "Bulgarian Split Squat", sets: sets(3, 6, 40) },
      { exercise: "Dumbbell Shoulder Press", sets: sets(3, 8, 22.5) },
      { exercise: "Tricep Pushdowns", sets: sets(3, 12) },
      { exercise: "Lateral Raises", sets: sets(3, 12) },
    ],
    notes:
      "Benk uke 1 av nedlasting. Split squat bare 6 per bein: trøtte bein etter A dagen før. Kabel-crunch og face pull droppet.",
  },
];

export const season2026: ProgramDefinition = {
  slug: "season-2026",
  name: "Sesong 2026",
  description:
    "A/B med valgfri C, snitt to økter i uka, til golfsesongen slutter. Styrke som hovedmål, med rotasjon, stabilitet og mobilitet for golfen.",
  goalType: "muscle_gain",
  startsOn: "2026-08-15",
  endsOn: "2026-10-19",
  phases: [
    {
      name: "Sesong",
      startsOn: "2026-08-15",
      focus: "Hold vekten til alle sett og reps er nådd, så +2,5 kg. Ikke A og B to dager på rad.",
      sessions: [
        {
          label: "A",
          name: "Bein + trekk",
          exercises: [
            { exercise: "Back Squat", sets: 3, reps: "6", weightKg: 80, restSeconds: 180 },
            { exercise: "Romanian Deadlift", sets: 3, reps: "6", weightKg: 82.5, restSeconds: 150 },
            {
              exercise: "Pull-ups",
              sets: 3,
              reps: "6",
              weightKg: 5,
              restSeconds: 150,
              notes: "Vekten er tilleggsvekten.",
            },
            {
              exercise: "Seated Cable Row",
              sets: 3,
              reps: "10",
              weightKg: 61,
              restSeconds: 90,
              notes: "Eller nedtrekk.",
            },
            {
              exercise: "Face Pulls",
              sets: 3,
              reps: "10",
              weightKg: 28,
              restSeconds: 60,
              incrementKg: 1.25,
            },
            {
              exercise: "Pallof Press",
              sets: 3,
              reps: "10",
              weightKg: 10,
              restSeconds: 60,
              notes: "Per side. Anti-rotasjon.",
            },
          ],
        },
        {
          label: "B",
          name: "Press + unilaterale bein",
          exercises: [
            { exercise: "Bench Press", sets: 3, reps: "6-8", weightKg: 65, restSeconds: 180 },
            {
              exercise: "Bulgarian Split Squat",
              sets: 3,
              reps: "8",
              weightKg: 40,
              restSeconds: 120,
              notes: "Smith. Per bein.",
            },
            {
              exercise: "Dumbbell Shoulder Press",
              sets: 3,
              reps: "8",
              weightKg: 22.5,
              restSeconds: 120,
              notes: "Vekt per hantel.",
            },
            {
              exercise: "Face Pulls",
              sets: 3,
              reps: "10",
              weightKg: 28,
              restSeconds: 60,
              incrementKg: 1.25,
              notes: "Flyttes til A når den ikke rekkes her.",
            },
            { exercise: "Tricep Pushdowns", sets: 3, reps: "12", restSeconds: 60, superset: "S" },
            {
              exercise: "Lateral Raises",
              sets: 3,
              reps: "12",
              restSeconds: 60,
              superset: "S",
              incrementKg: 1,
            },
          ],
        },
        {
          label: "C",
          name: "Valgfri, ca. 45 min",
          optional: true,
          notes: "Bare når det er en tredje slot. Erstatter ikke A eller B.",
          exercises: [
            { exercise: "Chin-ups", sets: 3, reps: "8", notes: "Eller nedtrekk." },
            { exercise: "Bicep Curls", sets: 3, reps: "10" },
            { exercise: "Tricep Pushdowns", sets: 3, reps: "12" },
            { exercise: "Lateral Raises", sets: 3, reps: "12", incrementKg: 1 },
            { exercise: "Cable Crunch", sets: 3, reps: "12" },
            { exercise: "Hanging Leg Raise", sets: 3, reps: "10" },
            { exercise: "Pallof Press", sets: 3, reps: "10", weightKg: 10, notes: "Per side." },
            {
              exercise: "Open Book",
              sets: 2,
              reps: "8",
              notes: "Golfmobilitet, 5-8 min til sammen.",
            },
          ],
        },
        {
          label: "K",
          name: "Kveld: løp + mobilitet",
          optional: true,
          notes: "Ca. 50 min, uten overlapp med A.",
          exercises: [
            { exercise: "Easy Run", durationSeconds: 1200, notes: "Rolig på mølle." },
            { exercise: "Tricep Pushdowns", sets: 3, reps: "12" },
            { exercise: "Open Book", sets: 2, reps: "8", notes: "Per side." },
            { exercise: "Seated Torso Rotation", sets: 2, reps: "10" },
            { exercise: "Thread the Needle", sets: 2, reps: "8", notes: "Per side." },
            { exercise: "Dead Bug", sets: 3, reps: "10" },
            { exercise: "Side Plank", sets: 3, durationSeconds: 30, notes: "Per side." },
            { exercise: "Bird Dog", sets: 2, reps: "10" },
          ],
        },
      ],
    },
  ],
  history,
};
