import type { Locale } from "../../../lib/i18n/locale.js";

/**
 * How an exercise is done, shown from the workout logger: an animation from ExerciseDB
 * for most of the built-in library, a few cues in text for the rest.
 *
 * Each library exercise maps to one ExerciseDB animation by its id, chosen and checked
 * by hand (2026-11-05) rather than matched by name at run time. The animation is copied
 * into our own database the first time it is asked for (or ahead, by
 * `npm run training:animations`), so the app does not depend on ExerciseDB after that.
 * Changing an id here changes the URL, so a phone does not keep showing the old one.
 */
const ANIMATIONS: Record<string, string> = {
  "bench press": "EIeI8Vf",
  "incline bench press": "3TZduzM",
  "overhead press": "Kyd9Rz5",
  "dumbbell press": "SpYC0Kp",
  dips: "9WTm7dq",
  "push-ups": "I4hDWkc",
  "cable flyes": "0CXGHya",
  "barbell row": "eZyBC3j",
  "dumbbell row": "C0MA9bC",
  "pull-ups": "lBDjFxJ",
  "lat pulldown": "eYnzaCm",
  "face pulls": "wqNPGCg",
  "bicep curls": "NbVPDMW",
  "hammer curls": "2NpxjC1",
  deadlift: "ila4NZS",
  "romanian deadlift": "wQ2c4XD",
  "hip thrust": "qKBpF7I",
  "good mornings": "XlZ4lAC",
  "kettlebell swings": "UHJlbu3",
  "back squat": "Gnfo4FM",
  "front squat": "zG0zs85",
  "goblet squat": "yn8yg1r",
  "leg press": "10Z2DXU",
  lunges: "RRWFUcw",
  "bulgarian split squat": "qx4fgX7",
  plank: "VBAWRPG",
  "dead bug": "iny3m5y",
  "pallof press": "9pa4H5m",
  "cable crunch": "8xUv4J7",
  "hanging leg raise": "I3tsCnC",
  "lateral raises": "DsgkuIt",
  "tricep pushdowns": "3ZflifB",
  "leg curls": "17lJ1kr",
  "leg extensions": "my33uHU",
  burpees: "dK9394r",
  "jump squats": "LIlE5Tn",
  "mountain climbers": "RJgzwny",
  "battle ropes": "RJa4tCo",
  "seated cable row": "fUBheHs",
  "dumbbell shoulder press": "znQUdHY",
  "incline dumbbell press": "B3Rxp6L",
  "chin-ups": "T2mxWqc",
  "side plank": "RKjH6Lt",
};

/** For exercises ExerciseDB lacks: a few short cues, so the sheet always says something. */
const CUES: Record<string, { en: string[]; no: string[] }> = {
  "box jumps": {
    en: [
      "Feet hip-width, swing the arms and jump",
      "Land softly on the whole foot, knees over toes",
      "Stand up tall, then step down",
    ],
    no: [
      "Føttene i hoftebredde, sving armene og hopp",
      "Land mykt på hele foten, knærne over tærne",
      "Rett deg helt opp, gå så ned igjen",
    ],
  },
  "cable woodchop": {
    en: [
      "Side-on to the cable, arms long",
      "Turn from the hips and chest, not the arms",
      "Pivot on the back foot; slow on the way back",
    ],
    no: [
      "Stå på siden av kabelen, armene lange",
      "Vri fra hofter og bryst, ikke med armene",
      "Drei på bakre fot; rolig tilbake",
    ],
  },
  "bird dog": {
    en: [
      "On hands and knees, back flat",
      "Reach one arm and the opposite leg long",
      "Hold a breath, keep the hips level, switch sides",
    ],
    no: [
      "På alle fire, rett rygg",
      "Strekk én arm og motsatt bein langt ut",
      "Hold et pust, hoftene i ro, bytt side",
    ],
  },
  "open book": {
    en: [
      "Lie on the side, knees bent and together",
      "Open the top arm to the floor behind you",
      "Follow the hand with your eyes; knees stay down",
    ],
    no: [
      "Ligg på siden, knærne bøyd og samlet",
      "Åpne den øverste armen mot gulvet bak deg",
      "Følg hånden med blikket; knærne blir liggende",
    ],
  },
  "thread the needle": {
    en: [
      "On hands and knees",
      "Slide one arm under the other, shoulder to the floor",
      "Then reach it up to the ceiling; switch sides",
    ],
    no: [
      "På alle fire",
      "Før én arm under den andre, skulderen mot gulvet",
      "Strekk den så opp mot taket; bytt side",
    ],
  },
  "seated torso rotation": {
    en: [
      "Sit tall, arms crossed on the chest",
      "Turn the chest as far as it goes, hips still",
      "Slow, both ways",
    ],
    no: [
      "Sitt rett, armene i kors over brystet",
      "Vri brystet så langt det går, hoftene i ro",
      "Rolig, begge veier",
    ],
  },
  "90/90 hip switch": {
    en: [
      "Sit with both knees bent at 90 degrees",
      "Turn both knees to the other side",
      "Sit tall; hands behind for support if needed",
    ],
    no: [
      "Sitt med begge knær bøyd 90 grader",
      "Vipp begge knærne over til den andre siden",
      "Sitt rett; støtt med hendene bak om du må",
    ],
  },
  "med ball rotational throw": {
    en: [
      "Side-on to a wall, ball at the back hip",
      "Turn from the hips and throw into the wall",
      "Catch, reset, same side for all reps",
    ],
    no: [
      "Stå på siden av en vegg, ballen ved bakre hofte",
      "Vri fra hoftene og kast i veggen",
      "Ta imot, still deg opp, samme side alle repetisjonene",
    ],
  },
};

/** The ExerciseDB id of an exercise's animation, if it has one. */
export function animationId(exercise: string): string | undefined {
  return ANIMATIONS[exercise.trim().toLowerCase()];
}

/** Every animation the library uses, for the server to allow and the script to copy. */
export const ANIMATION_IDS: readonly string[] = [...new Set(Object.values(ANIMATIONS))];

/** Cues in text for an exercise without an animation, if there are any. */
export function exerciseCues(exercise: string, locale: Locale): string[] | undefined {
  return CUES[exercise.trim().toLowerCase()]?.[locale];
}

/** Whether there is anything to show for an exercise. */
export function hasGuide(exercise: string): boolean {
  return animationId(exercise) !== undefined || exerciseCues(exercise, "en") !== undefined;
}

/** The exercises with an animation and those with cues, for the test that checks them. */
export const GUIDED = { animations: Object.keys(ANIMATIONS), cues: Object.keys(CUES) };
