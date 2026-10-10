import type { LanguageModel } from "ai";
import type { Locale } from "../../../../src/lib/i18n/locale.js";
import {
  expandBlueprint,
  MAX_EXERCISES_PER_WORKOUT,
  programBlueprintSchema,
  type ProgramPlan,
} from "../../../../src/modules/training/domain/plan.js";
import { buildSystemPrompt, generateStructured } from "./prompts.js";

const PLAN_PROMPT = `You design training programs.

You produce ONE representative week. The application derives the remaining
weeks from it, so do not try to write out a whole block.

Rules:
- Give at most the requested number of workouts, each on a distinct day.
- dayOfWeek is ISO: 1 = Monday ... 7 = Sunday.
- At most ${MAX_EXERCISES_PER_WORKOUT} exercises per workout.
- Prefer exercises from the provided library and name them exactly as listed.
  If a movement you need is missing, name it plainly anyway.
- Weights are kilograms. Only prescribe a weight when the user has told you
  enough to pick one; otherwise leave it out and prescribe an RPE instead.
- RPE is 1-10 and may use one decimal (e.g. 7.5).
- Every strength exercise has sets and reps. reps is free text, so ranges
  ("8-12") and "AMRAP" are both fine.
- A hold (a plank, a dead hang) has sets and durationSeconds per set instead of reps.
- Cardio has durationSeconds and/or distanceMeters and no sets.
- totalWeeks should suit the goal; 4 is a sensible default.
- Respect stated constraints: injuries, available equipment, time per session,
  and exercises the user dislikes.`;

export type GenerateProgramInput = {
  /** The user's own words about what they want. */
  description: string;
  /** Names the model should prefer. */
  exerciseLibrary: string[];
  daysPerWeek?: number;
  totalWeeks?: number;
};

export function buildPlanPrompt(input: GenerateProgramInput): string {
  const lines = ["USER DESCRIPTION:", input.description, ""];

  if (input.daysPerWeek) {
    lines.push(`Use at most ${input.daysPerWeek} workout(s) per week.`);
  }

  if (input.totalWeeks) {
    lines.push(`The block should run ${input.totalWeeks} week(s).`);
  }

  lines.push("", "EXERCISE LIBRARY:", input.exerciseLibrary.join(", "));

  return lines.join("\n");
}

/** One week from the model, expanded into the whole block by plain arithmetic. */
export async function generateProgramPlan(
  model: LanguageModel,
  input: GenerateProgramInput,
  locale: Locale,
): Promise<ProgramPlan> {
  const blueprint = await generateStructured(model, {
    system: buildSystemPrompt(PLAN_PROMPT, locale),
    prompt: buildPlanPrompt(input),
    schema: programBlueprintSchema,
  });

  return expandBlueprint({
    ...blueprint,
    daysPerWeek: input.daysPerWeek ?? blueprint.daysPerWeek,
    totalWeeks: input.totalWeeks ?? blueprint.totalWeeks,
  });
}
