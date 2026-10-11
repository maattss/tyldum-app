import type { Locale } from "../../../lib/i18n/locale.js";

/**
 * Norwegian names for the built-in exercise library and its muscle groups and equipment.
 *
 * The database keeps the English names, because they are what the AI is given and must
 * answer with exactly (see languageInstruction): a translated name would no longer match
 * the library and would be added as a new exercise. So the translation happens only here,
 * on the way to the screen. An exercise the user added keeps the name they gave it.
 */

const EXERCISES: Record<string, string> = {
  "bench press": "Benkpress",
  "incline bench press": "Skrå benkpress",
  "overhead press": "Skulderpress",
  "dumbbell press": "Benkpress med manualer",
  dips: "Dips",
  "push-ups": "Armhevinger",
  "cable flyes": "Flyes i kabel",
  "barbell row": "Roing med vektstang",
  "dumbbell row": "Roing med manual",
  "pull-ups": "Pull-ups",
  "lat pulldown": "Nedtrekk",
  "face pulls": "Face pulls",
  "bicep curls": "Bicepscurl",
  "hammer curls": "Hammercurl",
  deadlift: "Markløft",
  "romanian deadlift": "Rumensk markløft",
  "hip thrust": "Hip thrust",
  "good mornings": "Good mornings",
  "kettlebell swings": "Kettlebellsving",
  "back squat": "Knebøy",
  "front squat": "Frontbøy",
  "goblet squat": "Goblet squat",
  "leg press": "Beinpress",
  lunges: "Utfall",
  "bulgarian split squat": "Bulgarsk utfallsbøy",
  plank: "Planke",
  "dead bug": "Dead bug",
  "pallof press": "Pallof press",
  "cable crunch": "Kabelcrunch",
  "hanging leg raise": "Hengende beinløft",
  "lateral raises": "Sidehev",
  "tricep pushdowns": "Triceps pushdown",
  "leg curls": "Lårcurl",
  "leg extensions": "Beinspark",
  "easy run": "Rolig løpetur",
  "tempo run": "Tempoløp",
  "interval run": "Intervalløp",
  "long run": "Langtur",
  "sprint intervals": "Sprintintervaller",
  "brisk walk": "Rask gåtur",
  "incline walk": "Gange i motbakke",
  rucking: "Gåtur med sekk",
  "easy ride": "Rolig sykkeltur",
  "tempo ride": "Temposykling",
  "hill intervals": "Bakkeintervaller",
  "spin class": "Spinning",
  burpees: "Burpees",
  "jump squats": "Hoppbøy",
  "mountain climbers": "Fjellklatrer",
  "battle ropes": "Battle ropes",
  "box jumps": "Bokshopp",
  "seated cable row": "Sittende roing",
  "dumbbell shoulder press": "Skulderpress med manualer",
  "incline dumbbell press": "Skrå benkpress med manualer",
  "chin-ups": "Chins",
  "cable woodchop": "Vedhogger i kabel",
  "side plank": "Sideplanke",
  "bird dog": "Bird dog",
  "open book": "Open book",
  "thread the needle": "Thread the needle",
  "seated torso rotation": "Sittende overkroppsrotasjon",
  "90/90 hip switch": "90/90-hoftebytte",
  "med ball rotational throw": "Rotasjonskast med medisinball",
};

const MUSCLE_GROUPS: Record<string, string> = {
  abs: "mage",
  biceps: "biceps",
  brachialis: "brachialis",
  chest: "bryst",
  core: "kjerne",
  "front delts": "fremre skulder",
  glutes: "sete",
  hamstrings: "baksiden av lår",
  "hip flexors": "hoftebøyere",
  lats: "latissimus",
  "lower back": "korsrygg",
  obliques: "skrå magemuskler",
  quads: "forsiden av lår",
  "rear delts": "bakre skulder",
  rhomboids: "rhomboideus",
  "rotator cuff": "rotatorcuff",
  shoulders: "skuldre",
  "side delts": "sideskulder",
  traps: "trapezius",
  triceps: "triceps",
  "upper back": "øvre rygg",
  "upper chest": "øvre bryst",
};

const EQUIPMENT: Record<string, string> = {
  barbell: "vektstang",
  bench: "benk",
  bodyweight: "egen kroppsvekt",
  "cable machine": "kabelmaskin",
  "dip bars": "dipsstativ",
  dumbbell: "manual",
  dumbbells: "manualer",
  "incline bench": "skråbenk",
  kettlebell: "kettlebell",
  "leg curl machine": "lårcurlmaskin",
  "leg extension machine": "beinsparkmaskin",
  "leg press machine": "beinpressmaskin",
  "pull-up bar": "pull-up-stang",
  "squat rack": "knebøystativ",
  "medicine ball": "medisinball",
};

/** The translation tables, for the test that checks they cover the whole library. */
export const NORWEGIAN = {
  exercises: EXERCISES,
  muscleGroups: MUSCLE_GROUPS,
  equipment: EQUIPMENT,
};

function translate(table: Record<string, string>, text: string, locale: Locale): string {
  return locale === "no" ? (table[text.trim().toLowerCase()] ?? text) : text;
}

/** An exercise's name in the language showing; the user's own exercises as they named them. */
export function exerciseName(name: string, locale: Locale): string {
  return translate(EXERCISES, name, locale);
}

export function muscleGroupName(group: string, locale: Locale): string {
  return translate(MUSCLE_GROUPS, group, locale);
}

export function equipmentName(item: string, locale: Locale): string {
  return translate(EQUIPMENT, item, locale);
}

/**
 * Exercises where the logged weight is what is added to the body (a belt or a vest), so
 * it reads "+5 kg", and 0 means bodyweight alone.
 */
const ADDED_WEIGHT = new Set(["pull-ups", "chin-ups", "dips"]);

export function addsToBodyweight(name: string): boolean {
  return ADDED_WEIGHT.has(name.trim().toLowerCase());
}
