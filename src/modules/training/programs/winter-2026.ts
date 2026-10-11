import type {
  ExerciseDefinition,
  PhaseDefinition,
  ProgramDefinition,
  SessionDefinition,
} from "./types.js";

/**
 * Mats's winter program, 20 October 2026 to 31 March 2027: a proposal by Claude from his
 * own outline (four rotating sessions U1, O1, U2, O2; phases volume, heavy strength,
 * transition and speed; three strength sessions a week). Read it as a draft to argue with.
 *
 * Reasoning, briefly:
 * - Four sessions in rotation at three a week means each comes round every nine or ten
 *   days, and two lower-body sessions never fall on consecutive days unless he trains
 *   four days in a row: U and O alternate, which is what fixes A ruining B.
 * - Pulling at least matches pressing in every phase (a vertical and a horizontal pull in
 *   each O session, face pulls in both), which is what shoulders that also swing a club
 *   need. Face pulls come first in the O sessions so they stop being the one dropped.
 * - The golf work answers his video: the swing was arm-driven with little chest rotation
 *   and he lost posture in the backswing. So: thoracic rotation (open book, woodchop),
 *   anti-rotation (Pallof), hip hinge and single-leg strength to hold posture, and in
 *   March rotational power (med ball throws) as the season nears.
 * - The heavy phase is two blocks with a light week over Christmas between them (his
 *   choice), rather than thirteen weeks without one.
 * - Starting weights come from his September and October lifts, lowered for higher reps
 *   in the volume phase; where there was nothing to go on they are left out, and the first
 *   session sets them. After that the progression rule takes over within each phase.
 */

const mobility: ExerciseDefinition[] = [
  { exercise: "Open Book", sets: 2, reps: "8", notes: "Per side. Rotasjon i brystryggen." },
  { exercise: "90/90 Hip Switch", sets: 2, reps: "8", notes: "Hofterotasjon." },
];

/**
 * The weekly run his own baseline counts (three strength sessions, one run, one range
 * session), with the rotation and stability work from his season evening session. Outside
 * the rotation, so a week without it moves nothing.
 */
const run: SessionDefinition = {
  label: "K",
  name: "Løp + mobilitet",
  optional: true,
  notes: "Ca. 45 min. Ikke dagen før U1 eller U2.",
  exercises: [
    { exercise: "Easy Run", durationSeconds: 1500, notes: "Rolig, du skal kunne snakke." },
    { exercise: "Open Book", sets: 2, reps: "8", notes: "Per side." },
    { exercise: "Thread the Needle", sets: 2, reps: "8", notes: "Per side." },
    { exercise: "90/90 Hip Switch", sets: 2, reps: "8" },
    { exercise: "Dead Bug", sets: 3, reps: "10" },
    { exercise: "Bird Dog", sets: 2, reps: "10" },
  ],
};

const volume: PhaseDefinition = {
  name: "Volum",
  startsOn: "2026-10-20",
  focus:
    "Muskelvekst: 8-12 reps, RPE 7-8, to reps i reserve. Lær inn rotasjonsøvelsene mens vektene er moderate.",
  sessions: [
    {
      label: "U1",
      name: "Knebøyfokus",
      exercises: [
        { exercise: "Back Squat", sets: 4, reps: "8", weightKg: 70, restSeconds: 150 },
        {
          exercise: "Bulgarian Split Squat",
          sets: 3,
          reps: "10",
          weightKg: 35,
          restSeconds: 90,
          notes: "Smith. Per bein.",
        },
        { exercise: "Leg Curls", sets: 3, reps: "12", restSeconds: 60 },
        {
          exercise: "Pallof Press",
          sets: 3,
          reps: "10",
          weightKg: 10,
          restSeconds: 45,
          notes: "Per side.",
        },
        ...mobility,
      ],
    },
    {
      label: "O1",
      name: "Horisontalt press + vertikalt trekk",
      exercises: [
        {
          exercise: "Face Pulls",
          sets: 3,
          reps: "15",
          weightKg: 22.5,
          restSeconds: 45,
          incrementKg: 1.25,
        },
        { exercise: "Bench Press", sets: 4, reps: "8", weightKg: 62.5, restSeconds: 150 },
        {
          exercise: "Pull-ups",
          sets: 4,
          reps: "8",
          weightKg: 0,
          restSeconds: 120,
          notes: "Tilleggsvekt.",
        },
        {
          exercise: "Incline Dumbbell Press",
          sets: 3,
          reps: "10",
          restSeconds: 90,
          notes: "Vekt per hantel.",
        },
        { exercise: "Lat Pulldown", sets: 3, reps: "12", weightKg: 55, restSeconds: 90 },
        {
          exercise: "Lateral Raises",
          sets: 3,
          reps: "15",
          restSeconds: 45,
          superset: "S",
          incrementKg: 1,
        },
        { exercise: "Tricep Pushdowns", sets: 3, reps: "12", restSeconds: 45, superset: "S" },
      ],
    },
    {
      label: "U2",
      name: "Hofteledd",
      exercises: [
        { exercise: "Romanian Deadlift", sets: 4, reps: "8", weightKg: 72.5, restSeconds: 150 },
        { exercise: "Hip Thrust", sets: 3, reps: "10", restSeconds: 90 },
        { exercise: "Lunges", sets: 3, reps: "10", restSeconds: 90, notes: "Per bein, hantler." },
        {
          exercise: "Cable Woodchop",
          sets: 3,
          reps: "10",
          restSeconds: 45,
          notes: "Per side. Roter fra hofter og bryst, armene lange.",
        },
        { exercise: "Side Plank", sets: 3, durationSeconds: 30, notes: "Per side." },
        ...mobility.slice(0, 1),
      ],
    },
    {
      label: "O2",
      name: "Vertikalt press + horisontalt trekk",
      exercises: [
        {
          exercise: "Face Pulls",
          sets: 3,
          reps: "15",
          weightKg: 22.5,
          restSeconds: 45,
          incrementKg: 1.25,
        },
        {
          exercise: "Dumbbell Shoulder Press",
          sets: 4,
          reps: "10",
          weightKg: 20,
          restSeconds: 120,
          notes: "Vekt per hantel.",
        },
        { exercise: "Seated Cable Row", sets: 4, reps: "10", weightKg: 55, restSeconds: 90 },
        {
          exercise: "Chin-ups",
          sets: 3,
          reps: "8",
          weightKg: 0,
          restSeconds: 120,
          notes: "Tilleggsvekt.",
        },
        { exercise: "Bicep Curls", sets: 3, reps: "12", restSeconds: 60, superset: "S" },
        { exercise: "Dips", sets: 3, reps: "10", restSeconds: 60, superset: "S" },
        { exercise: "Hanging Leg Raise", sets: 3, reps: "10", restSeconds: 60 },
      ],
    },
    run,
  ],
};

/** The heavy squat starts where the phase before ended, as the logger suggests. */
const START_FROM_LAST_PHASE = "Start på vekten fra siste økt i forrige fase.";

const heavy1: PhaseDefinition = {
  name: "Tung styrke 1",
  startsOn: "2026-12-01",
  focus:
    "Styrke: hovedløftene 4-6 reps, RPE 8, lengre pauser. Tilbehøret holdes på 8-10 for muskelmassen.",
  sessions: [
    {
      label: "U1",
      name: "Knebøyfokus",
      exercises: [
        {
          exercise: "Back Squat",
          sets: 4,
          reps: "5",
          restSeconds: 210,
          notes: START_FROM_LAST_PHASE,
        },
        {
          exercise: "Bulgarian Split Squat",
          sets: 3,
          reps: "8",
          restSeconds: 120,
          notes: "Per bein.",
        },
        { exercise: "Leg Curls", sets: 3, reps: "10", restSeconds: 60 },
        {
          exercise: "Pallof Press",
          sets: 3,
          reps: "8",
          restSeconds: 45,
          notes: "Per side, tyngre enn i volumfasen.",
        },
        ...mobility,
      ],
    },
    {
      label: "O1",
      name: "Horisontalt press + vertikalt trekk",
      exercises: [
        { exercise: "Face Pulls", sets: 3, reps: "12", restSeconds: 45, incrementKg: 1.25 },
        { exercise: "Bench Press", sets: 4, reps: "5", restSeconds: 210 },
        { exercise: "Pull-ups", sets: 4, reps: "5", restSeconds: 150, notes: "Tilleggsvekt." },
        { exercise: "Incline Dumbbell Press", sets: 3, reps: "8", restSeconds: 90 },
        { exercise: "Lat Pulldown", sets: 3, reps: "10", restSeconds: 90 },
        { exercise: "Lateral Raises", sets: 3, reps: "12", restSeconds: 45, incrementKg: 1 },
      ],
    },
    {
      label: "U2",
      name: "Hofteledd",
      exercises: [
        { exercise: "Romanian Deadlift", sets: 4, reps: "5", restSeconds: 180 },
        { exercise: "Hip Thrust", sets: 3, reps: "8", restSeconds: 120 },
        { exercise: "Lunges", sets: 3, reps: "8", restSeconds: 90, notes: "Per bein." },
        {
          exercise: "Cable Woodchop",
          sets: 3,
          reps: "8",
          restSeconds: 60,
          notes: "Per side, tyngre.",
        },
        { exercise: "Side Plank", sets: 3, durationSeconds: 40, notes: "Per side." },
      ],
    },
    {
      label: "O2",
      name: "Vertikalt press + horisontalt trekk",
      exercises: [
        { exercise: "Face Pulls", sets: 3, reps: "12", restSeconds: 45, incrementKg: 1.25 },
        { exercise: "Dumbbell Shoulder Press", sets: 4, reps: "6", restSeconds: 150 },
        { exercise: "Seated Cable Row", sets: 4, reps: "8", restSeconds: 90 },
        { exercise: "Chin-ups", sets: 3, reps: "6", restSeconds: 150, notes: "Tilleggsvekt." },
        { exercise: "Bicep Curls", sets: 3, reps: "10", restSeconds: 60 },
        { exercise: "Hanging Leg Raise", sets: 3, reps: "12", restSeconds: 60 },
      ],
    },
    run,
  ],
};

/**
 * The light week over Christmas that splits the heavy phase in two (Mats asked for it on
 * 11 October): the same sessions with about 60 % of the sets and the weights eased off, so
 * strength holds while joints and sleep catch up.
 */
const christmas: PhaseDefinition = {
  name: "Lett uke (jul)",
  startsOn: "2026-12-21",
  deload: true,
  focus:
    "Nedlasting: omtrent 85 % av vektene fra siste tunge økt, færre sett, RPE 6. Ingen rekorder.",
  sessions: heavy1.sessions.map((session) =>
    session.optional
      ? session
      : {
          ...session,
          exercises: session.exercises.map((exercise) => ({
            ...exercise,
            sets: exercise.sets ? Math.max(1, Math.round(exercise.sets * 0.6)) : undefined,
            // The light week eases off instead, so it leaves out where heavy starts.
            notes: [
              exercise.notes === START_FROM_LAST_PHASE ? undefined : exercise.notes,
              "Lett: ca. 85 % av sist.",
            ]
              .filter(Boolean)
              .join(" "),
          })),
        },
  ),
};

/** The second heavy block, after Christmas, the same sessions as the first. */
const heavy2: PhaseDefinition = {
  ...heavy1,
  name: "Tung styrke 2",
  startsOn: "2026-12-28",
  focus: "Styrke igjen etter jul: start på vektene fra siste økt i Tung styrke 1, så samme regel.",
};

const transition: PhaseDefinition = {
  name: "Overgang og fart",
  startsOn: "2027-03-01",
  focus:
    "Mot sesongen: mindre volum, hold styrken med 3 × 3-5, og tren fart og rotasjonskraft. Hvert eksplosivt rep med full innsats og full hvile.",
  sessions: [
    {
      label: "U1",
      name: "Knebøy + spenst",
      exercises: [
        {
          exercise: "Jump Squats",
          sets: 3,
          reps: "5",
          restSeconds: 90,
          notes: "Kroppsvekt, maks høyde.",
        },
        { exercise: "Back Squat", sets: 3, reps: "4", restSeconds: 180 },
        {
          exercise: "Bulgarian Split Squat",
          sets: 2,
          reps: "8",
          restSeconds: 90,
          notes: "Per bein.",
        },
        { exercise: "Pallof Press", sets: 3, reps: "8", restSeconds: 45, notes: "Per side." },
        ...mobility,
      ],
    },
    {
      label: "O1",
      name: "Press + trekk",
      exercises: [
        { exercise: "Face Pulls", sets: 3, reps: "12", restSeconds: 45, incrementKg: 1.25 },
        { exercise: "Bench Press", sets: 3, reps: "4", restSeconds: 180 },
        { exercise: "Pull-ups", sets: 3, reps: "5", restSeconds: 150, notes: "Tilleggsvekt." },
        { exercise: "Lat Pulldown", sets: 2, reps: "10", restSeconds: 90 },
      ],
    },
    {
      label: "U2",
      name: "Hofteledd + rotasjonskraft",
      exercises: [
        {
          exercise: "Med Ball Rotational Throw",
          sets: 4,
          reps: "5",
          restSeconds: 60,
          notes: "Per side, 3-4 kg ball mot vegg. Kast fra hoftene, ikke armene.",
        },
        { exercise: "Kettlebell Swings", sets: 3, reps: "10", restSeconds: 60 },
        { exercise: "Romanian Deadlift", sets: 3, reps: "5", restSeconds: 150 },
        {
          exercise: "Cable Woodchop",
          sets: 3,
          reps: "6",
          restSeconds: 60,
          notes: "Per side, raskt.",
        },
        { exercise: "Side Plank", sets: 2, durationSeconds: 40, notes: "Per side." },
      ],
    },
    {
      label: "O2",
      name: "Skulderpress + roing",
      exercises: [
        { exercise: "Face Pulls", sets: 3, reps: "12", restSeconds: 45, incrementKg: 1.25 },
        { exercise: "Dumbbell Shoulder Press", sets: 3, reps: "6", restSeconds: 120 },
        { exercise: "Seated Cable Row", sets: 3, reps: "8", restSeconds: 90 },
        { exercise: "Chin-ups", sets: 2, reps: "6", restSeconds: 120 },
        { exercise: "Hanging Leg Raise", sets: 2, reps: "12", restSeconds: 60 },
      ],
    },
    run,
  ],
};

export const winter2026: ProgramDefinition = {
  slug: "winter-2026",
  name: "Vinter 2026/27",
  description:
    "Fire økter i rotasjon (U1, O1, U2, O2), tre i uka, i tre faser: volum, tung styrke, overgang og fart. Mer muskel uten kutt, og rotasjon, posture og kraft for golfen.",
  goalType: "muscle_gain",
  startsOn: "2026-10-20",
  endsOn: "2027-03-31",
  phases: [volume, heavy1, christmas, heavy2, transition],
};
