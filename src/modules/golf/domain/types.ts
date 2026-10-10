import type { Localized } from "../../../lib/i18n/locale.js";
import type { Difficulty, DrillCategory, FaultId } from "./kinds.js";

/** One drill: what it is for and how to do it. */
export type Drill = {
  id: string;
  category: DrillCategory;
  difficulty: Difficulty;
  /** Roughly how long a useful round of it takes. */
  minutes: number;
  name: Localized;
  /** What the drill trains, in a sentence. */
  goal: Localized;
  /** What you need beyond a club and balls; empty if nothing. */
  equipment: Localized<string[]>;
  steps: Localized<string[]>;
  /** How people get the drill itself wrong. */
  watchFor: Localized<string[]>;
};

/** One reason a fault happens, how to tell it is yours, and what to practise. */
export type Cause = {
  id: string;
  name: Localized;
  /** What you see or feel when this is the cause: the ball, the divot, the strike. */
  signs: Localized<string[]>;
  /** Why it produces the fault, plainly. */
  why: Localized;
  /** The change to make, in a sentence. */
  fix: Localized;
  /** Drill ids, most useful first. */
  drills: string[];
};

/** A symptom you can see on the course, and its likely causes, most common first. */
export type Fault = {
  id: FaultId;
  name: Localized;
  /** What it looks like, so the right fault is picked. */
  symptom: Localized;
  /** What to understand before the causes: ball flight, low point, distance control. */
  basics: Localized;
  causes: Cause[];
};
