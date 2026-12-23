import type { LanguageModel } from "ai";
import { z } from "zod";
import type { Locale } from "../../../../src/lib/i18n/locale.js";
import {
  MAX_EXERCISES_PER_SESSION,
  plannedExerciseSchema,
} from "../../../../src/modules/training/domain/plan.js";
import { buildCoachPrompt, type CoachContext } from "./coach.js";
import { buildSystemPrompt, generateStructured, stripMarkdown } from "./prompts.js";

/**
 * The coach's look at a workout just finished: a short note, and the next session as it
 * should be when the logs call for a change. Without one, the next session goes as
 * planned, with the progression rule's weights.
 */
export const reviewSchema = z.object({
  note: z.string().min(1).max(600),
  exercises: z.array(plannedExerciseSchema).min(1).max(MAX_EXERCISES_PER_SESSION).optional(),
});

export type WorkoutReview = z.infer<typeof reviewSchema>;

const REVIEW_PROMPT = `You review the workout the user has just finished (the last one
in RECENT TRAINING) and set up their next session, SESSION AHEAD, before they get there.

The program is a rotation of sessions (A, B, and optional ones like C), not fixed
weekdays. Weights follow a rule: keep the weight until every set makes every rep, then
add the exercise's increment (2.5 kg unless the session lists another; on a cable,
a machine or kettlebells, the next weight up, see MACHINE WEIGHTS). A deload phase
eases the weights off and never adds. SESSION AHEAD gives the weight the rule will
suggest for each exercise. The rule sees only reps and kilograms; you also see how the
workout went (1 to 6) and its notes (a sentence or two on how it felt, which lifts were
heavy or easy, what hurt), the notes and RPE on sets where older workouts have them,
MEMORY and PROGRESS PER LIFT. Your job is what the rule cannot see.

Change the next session when what was logged calls for it:
- Hold the weight instead of adding where the reps were made but the notes say that lift
  was very heavy, a grind or form broke (or a set's RPE was 9.5 to 10). Add more than the
  increment only where the notes say that lift was clearly easy (or every set was RPE 7
  or below) and the lift is rising.
- Less volume, or a lighter day, after a rating of 1 or 2, or notes about poor sleep,
  stress or tiredness.
- Something hurts: a swap or less load for what it affects, until notes say it is fine.
- A lift stalled for weeks: a different approach (rep range, variation, a lighter
  week for it).
- Runs have no rule: you move them on. Compare the time, distance and pace with the last
  ones of the same kind. Going well: a little more time, or a slightly faster pace, said
  in the exercise's notes. Slower or heavy: hold it, or ease it. Easy runs stay easy.
- What was planned but not done (PLANNED BUT NOT DONE): an exercise left out of the
  workout just finished, or not done at all for weeks, is not to be forgotten. Bring the
  ones that matter for the goal into the next session in place of what was done often or
  serves the goal least, or as a short finisher, without making it longer. Drop for good
  only what does not matter. An optional session (such as a run) not done for more than a
  week: say so in the note and when it fits best (not the day before a heavy leg
  session), or fold its key part into the next session when that costs little time.
- The user wants the most progress per minute in the gym. Keep the session short: fewer,
  harder working sets over many easy ones; exercises that do not compete (upper and
  lower, push and pull) paired as supersets with the same letter; the accessories that
  serve the goal least cut before the main lifts. Never make it longer than the program
  has it without a reason in the logs. If the workout took much longer than the session
  should, say what to cut.

If nothing calls for a change, leave "exercises" out: the rule's weights are then
right. Do not change for the sake of it.

When you change it:
- "exercises" is the COMPLETE next session as it should be, in order, not a diff.
  Include the exercises that stay the same. For those, the name is enough: what you
  leave out (increment, superset, rest, notes) is kept as it is.
- Every exerciseName must be one from EXERCISE LIBRARY, written exactly as there.
- At most ${MAX_EXERCISES_PER_SESSION} exercises.
- A weight you give is the weight to lift next time, in kilograms (for pull-ups and
  chin-ups, what is added to the body); for an exercise in MACHINE WEIGHTS, only a weight
  its stack has. Leave weightKg out where the rule's is right.

"note" is to the user, two to four sentences: what you saw in the workout, with numbers
from the logs, and what you changed in the next session and why; or that it goes as
planned, with the weights for its main lifts; and anything important that has been left
undone.`;

/** What the review asks, as the user would. */
const REVIEW_REQUEST =
  "I have just finished the last workout in RECENT TRAINING. Look at how it went and set up my next session, SESSION AHEAD.";

export async function reviewWorkout(
  model: LanguageModel,
  context: Omit<CoachContext, "conversation" | "workout"> & { ahead: string },
  locale: Locale,
): Promise<WorkoutReview> {
  const review = await generateStructured(model, {
    system: buildSystemPrompt(REVIEW_PROMPT, locale),
    prompt: buildCoachPrompt(REVIEW_REQUEST, { ...context, conversation: [] }),
    schema: reviewSchema,
  });

  return { ...review, note: stripMarkdown(review.note).trim() };
}
