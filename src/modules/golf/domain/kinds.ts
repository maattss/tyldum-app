import type { Localized } from "../../../lib/i18n/locale.js";

/**
 * The golf module's fixed vocabularies, shared by the database enums, the API's
 * validation and the pages.
 */

export const FAULT_IDS = [
  "slice",
  "hook",
  "contact",
  "fat",
  "thin",
  "shank",
  "three_putt",
] as const;

export type FaultId = (typeof FAULT_IDS)[number];

export const DRILL_CATEGORIES = [
  "setup",
  "driving",
  "irons",
  "short_game",
  "putting",
  "bunker",
  "mental",
] as const;

export type DrillCategory = (typeof DRILL_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<DrillCategory, Localized> = {
  setup: { en: "Setup", no: "Oppstilling" },
  driving: { en: "Driving", no: "Driving" },
  irons: { en: "Irons", no: "Jern" },
  short_game: { en: "Short game", no: "Kortspill" },
  putting: { en: "Putting", no: "Putting" },
  bunker: { en: "Bunker", no: "Bunker" },
  mental: { en: "Mental", no: "Mentalt" },
};

/** 1 is for anyone; 3 needs a repeatable swing to get anything from it. */
export type Difficulty = 1 | 2 | 3;

export const DIFFICULTY_LABELS: Record<Difficulty, Localized> = {
  1: { en: "Easy", no: "Lett" },
  2: { en: "Medium", no: "Middels" },
  3: { en: "Hard", no: "Krevende" },
};
