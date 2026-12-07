import type {
  ExerciseDefinition,
  PhaseDefinition,
  ProgramDefinition,
  SessionDefinition,
} from "./types.js";

/**
 * Mats's program for the rest of the winter, 28 December 2026 to 31 March 2027, in place of
 * Vinter 2026/27 after the Christmas week. He asked for it on 7 December: less golf and less
 * pure strength, more general fitness; looking good and staying fit come first, golf is a
 * bonus. Three days a week is what he can do, and he prefers running.
 *
 * Reasoning, briefly:
 * - Three full-body sessions (A, B, C), one each a week, rather than four rotating halves at
 *   three a week: every muscle is trained two or three times a week instead of once every
 *   nine or ten days, which is what builds muscle on three days.
 * - Main lifts in 6-8 and the rest in 8-15, for muscle rather than top strength. The ranges
 *   suit the progression rule: the first session carries the weight from the heavy block
 *   (5 reps), and the weight stays until every set reaches the top of the range.
 * - Shoulders and arms get more: lateral raises twice a week, biceps and triceps in every
 *   session, flyes for the chest.
 * - Every session ends with a run, as the three days have to cover fitness too: intervals
 *   (A), easy (B) and tempo (C). Fifteen to twenty minutes, on the treadmill or outside.
 * - Abs directly twice a week (cable crunch in B, hanging leg raise in C), in supersets so
 *   the sessions stay as long; he asked for more on 7 December.
 * - Golf is one exercise a session (Pallof, Bulgarian split squat for the posture, the
 *   woodchop), and in March rotational throws before the squats as the season nears.
 * - Supersets on the small exercises keep a session near 70 minutes, run included.
 */

/** The heavy block ended on 5 reps; a range lets the first sessions catch up. */
const FROM_HEAVY =
  "Starter på vekten fra desember. Klarer du under 6 reps, ta ned 5-10 % og bygg opp igjen.";

const sessionA: SessionDefinition = {
  label: "A",
  name: "Knebøy + benk + intervaller",
  notes: "Ca. 70 min med løpingen.",
  exercises: [
    {
      exercise: "Back Squat",
      sets: 4,
      reps: "6-8",
      restSeconds: 150,
      notes: FROM_HEAVY,
    },
    {
      exercise: "Bench Press",
      sets: 4,
      reps: "6-8",
      restSeconds: 150,
      notes: FROM_HEAVY,
    },
    { exercise: "Seated Cable Row", sets: 3, reps: "8-12", restSeconds: 90 },
    {
      exercise: "Lateral Raises",
      sets: 3,
      reps: "12-15",
      restSeconds: 45,
      superset: "S",
      incrementKg: 1,
    },
    {
      exercise: "Tricep Pushdowns",
      sets: 3,
      reps: "10-12",
      restSeconds: 45,
      superset: "S",
    },
    {
      exercise: "Pallof Press",
      sets: 2,
      reps: "10",
      restSeconds: 45,
      notes: "Per side. Hold hoftene og brystet rett fram.",
    },
    {
      exercise: "Interval Run",
      durationSeconds: 900,
      notes: "3 min rolig, så 6 × 1 min hardt og 1 min rolig.",
    },
  ],
};

const sessionB: SessionDefinition = {
  label: "B",
  name: "Markløft + trekk + rolig løp",
  notes: "Ca. 70 min med løpingen.",
  exercises: [
    {
      exercise: "Romanian Deadlift",
      sets: 4,
      reps: "6-8",
      restSeconds: 150,
      notes: FROM_HEAVY,
    },
    {
      exercise: "Pull-ups",
      sets: 4,
      reps: "6-8",
      restSeconds: 120,
      notes: "Tilleggsvekt når du klarer 8 i alle sett.",
    },
    {
      exercise: "Dumbbell Shoulder Press",
      sets: 3,
      reps: "8-10",
      restSeconds: 60,
      superset: "M",
      notes: "Vekt per hantel.",
    },
    {
      exercise: "Cable Crunch",
      sets: 3,
      reps: "10-15",
      restSeconds: 45,
      superset: "M",
      notes: "Rull ned med magen, ikke dra med armene.",
    },
    {
      exercise: "Bulgarian Split Squat",
      sets: 3,
      reps: "8-10",
      restSeconds: 90,
      notes: "Smith. Per bein. Hold overkroppen stille, som i oppsvinget.",
    },
    {
      exercise: "Face Pulls",
      sets: 3,
      reps: "15",
      restSeconds: 45,
      superset: "S",
      incrementKg: 1.25,
    },
    {
      exercise: "Bicep Curls",
      sets: 3,
      reps: "10-12",
      restSeconds: 45,
      superset: "S",
    },
    {
      exercise: "Easy Run",
      durationSeconds: 1200,
      notes: "Rolig, du skal kunne snakke hele veien.",
    },
  ],
};

const sessionC: SessionDefinition = {
  label: "C",
  name: "Overkropp + kjerne + tempo",
  notes: "Ca. 70 min med løpingen.",
  exercises: [
    {
      exercise: "Incline Dumbbell Press",
      sets: 4,
      reps: "8-10",
      restSeconds: 120,
      notes: "Vekt per hantel.",
    },
    { exercise: "Lat Pulldown", sets: 3, reps: "10-12", restSeconds: 75 },
    { exercise: "Hip Thrust", sets: 3, reps: "8-12", restSeconds: 75 },
    {
      exercise: "Cable Flyes",
      sets: 3,
      reps: "12-15",
      restSeconds: 45,
      superset: "S",
    },
    {
      exercise: "Hammer Curls",
      sets: 3,
      reps: "10-12",
      restSeconds: 45,
      superset: "S",
    },
    { exercise: "Dips", sets: 3, reps: "8-12", restSeconds: 45, superset: "T" },
    {
      exercise: "Lateral Raises",
      sets: 3,
      reps: "12-15",
      restSeconds: 45,
      superset: "T",
      incrementKg: 1,
    },
    {
      exercise: "Cable Woodchop",
      sets: 2,
      reps: "10",
      restSeconds: 45,
      superset: "K",
      notes: "Per side. Roter fra hofter og bryst, armene lange.",
    },
    {
      exercise: "Hanging Leg Raise",
      sets: 3,
      reps: "10-15",
      restSeconds: 45,
      superset: "K",
    },
    {
      exercise: "Tempo Run",
      durationSeconds: 900,
      notes:
        "3 min rolig, så 10 min jevnt og anstrengende (du klarer bare korte setninger), 2 min rolig.",
    },
  ],
};

/** For a week with a fourth day; outside the rotation, so a week without it moves nothing. */
const longRun: SessionDefinition = {
  label: "K",
  name: "Langtur",
  optional: true,
  notes: "Bare når du har en fjerde dag.",
  exercises: [
    {
      exercise: "Long Run",
      durationSeconds: 2400,
      notes: "Rolig, du skal kunne snakke.",
    },
  ],
};

const build1: PhaseDefinition = {
  name: "Muskel og kondis 1",
  startsOn: "2026-12-28",
  focus:
    "Hele kroppen tre ganger i uka: hovedløftene 6-8 reps, resten 8-15, to reps i reserve. Løping etter hver økt.",
  sessions: [sessionA, sessionB, sessionC, longRun],
};

/**
 * A light week after six: the same sessions with about 60 % of the sets and the weights
 * eased off, and the runs easy.
 */
const light: PhaseDefinition = {
  name: "Lett uke",
  startsOn: "2027-02-08",
  deload: true,
  focus: "Nedlasting: omtrent 85 % av vektene, færre sett, rolig løping. Ingen rekorder.",
  sessions: build1.sessions.map((session) =>
    session.optional
      ? session
      : {
          ...session,
          exercises: session.exercises.map((exercise): ExerciseDefinition =>
            exercise.durationSeconds
              ? { ...exercise, notes: "Lett: rolig tempo hele veien." }
              : {
                  ...exercise,
                  sets: exercise.sets ? Math.max(1, Math.round(exercise.sets * 0.6)) : undefined,
                  notes: [
                    exercise.notes === FROM_HEAVY ? undefined : exercise.notes,
                    "Lett: ca. 85 % av sist.",
                  ]
                    .filter(Boolean)
                    .join(" "),
                },
          ),
        },
  ),
};

/** A session with one exercise swapped for others, the rest as it was. */
function swap(
  session: SessionDefinition,
  name: string,
  replacement: ExerciseDefinition[],
): SessionDefinition {
  return {
    ...session,
    exercises: session.exercises.flatMap((exercise) =>
      exercise.exercise === name ? replacement : [exercise],
    ),
  };
}

/** Without the note about December's weights: the second block starts from the first. */
function withoutHeavyNote(session: SessionDefinition): SessionDefinition {
  return {
    ...session,
    exercises: session.exercises.map((exercise) =>
      exercise.notes === FROM_HEAVY ? { ...exercise, notes: undefined } : exercise,
    ),
  };
}

/**
 * The second block: the same lifts, longer runs, and rotational throws before the squats in A
 * as the golf season nears.
 */
const build2: PhaseDefinition = {
  name: "Muskel og kondis 2",
  startsOn: "2027-02-15",
  focus:
    "Samme oppsett, start på vektene fra blokk 1. Litt lengre løping, og rotasjonskast foran knebøyen mot golfsesongen.",
  sessions: [
    {
      ...sessionA,
      exercises: [
        {
          exercise: "Med Ball Rotational Throw",
          sets: 3,
          reps: "5",
          restSeconds: 45,
          notes: "Per side, 3-4 kg ball mot vegg. Kast fra hoftene, ikke armene.",
        },
        ...swap(withoutHeavyNote(sessionA), "Pallof Press", []).exercises.map((exercise) =>
          exercise.exercise === "Interval Run"
            ? {
                ...exercise,
                durationSeconds: 1200,
                notes: "3 min rolig, så 8 × 1 min hardt og 1 min rolig.",
              }
            : exercise,
        ),
      ],
    },
    swap(withoutHeavyNote(sessionB), "Easy Run", [
      {
        exercise: "Easy Run",
        durationSeconds: 1500,
        notes: "Rolig, du skal kunne snakke hele veien.",
      },
    ]),
    swap(sessionC, "Tempo Run", [
      {
        exercise: "Tempo Run",
        durationSeconds: 1080,
        notes:
          "3 min rolig, så 2 × 6 min jevnt og anstrengende med 1 min rolig mellom, 2 min rolig.",
      },
    ]),
    longRun,
  ],
};

export const winter2027: ProgramDefinition = {
  slug: "winter-2027",
  name: "Vinter 2027: muskel og kondis",
  description:
    "Tre helkroppsøkter i uka (A, B, C), hver med løping til slutt. Muskler og form først, litt rotasjon og stabilitet for golfen.",
  goalType: "general_fitness",
  startsOn: "2026-12-28",
  endsOn: "2027-03-31",
  phases: [build1, light, build2],
};
