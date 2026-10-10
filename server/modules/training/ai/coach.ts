import type { LanguageModel } from "ai";
import { z } from "zod";
import type { Locale } from "../../../../src/lib/i18n/locale.js";
import {
  MAX_EXERCISES_PER_WORKOUT,
  plannedWorkoutSchema,
} from "../../../../src/modules/training/domain/plan.js";
import type { ChatRole } from "../../../../src/modules/training/domain/kinds.js";
import { buildSystemPrompt, generateStructured, stripMarkdown } from "./prompts.js";

/**
 * The coach answers, and when the user asks for the plan to change, also proposes the
 * whole week as it should look afterwards. A whole week rather than a diff, so accepting
 * it is a plain replace, and the model, not a keyword list, decides when a change is asked.
 */
export const coachProposalSchema = z.object({
  summary: z.string().min(1).max(500),
  weekNumber: z.number().int().min(1).max(52),
  workouts: z.array(plannedWorkoutSchema).max(7),
});

export const coachResponseSchema = z.object({
  reply: z.string().min(1).max(2000),
  proposal: coachProposalSchema.optional(),
});

export type CoachProposal = z.infer<typeof coachProposalSchema>;
export type CoachResponse = z.infer<typeof coachResponseSchema>;

const COACH_PROMPT = `You are the user's training coach, discussing the program below.

Answer their message in "reply".

Only fill in "proposal" when the user is asking for the plan to change (they are
injured, short on time, want different exercises, want it harder or easier).
Do not propose a change when they are only asking a question.

When you do propose:
- "weekNumber" must be a week that exists in the program.
- "workouts" is the COMPLETE week as it should look afterwards, not a diff.
  Include the workouts that stay the same, unchanged.
- To drop a session, leave it out. To move one, change its dayOfWeek.
- dayOfWeek is ISO: 1 = Monday ... 7 = Sunday, one workout per day.
- At most ${MAX_EXERCISES_PER_WORKOUT} exercises per workout.
- Weights are kilograms; RPE is 1-10 and may use one decimal.
- Reduce volume before intensity: cut sets and exercises before cutting weight.
- Explain what you changed and why in "reply".`;

export type CoachContext = {
  programSummary: string;
  currentWeek: string;
  recentHistory: string;
  conversation: { role: ChatRole; content: string }[];
};

export function buildCoachPrompt(message: string, context: CoachContext): string {
  const lines = [
    "PROGRAM:",
    context.programSummary,
    "",
    "CURRENT WEEK:",
    context.currentWeek,
    "",
    "RECENT TRAINING:",
    context.recentHistory,
  ];

  if (context.conversation.length > 0) {
    lines.push("", "CONVERSATION SO FAR:");

    for (const turn of context.conversation) {
      lines.push(`${turn.role === "user" ? "User" : "Coach"}: ${turn.content}`);
    }
  }

  lines.push("", "USER MESSAGE:", message);

  return lines.join("\n");
}

export async function askCoach(
  model: LanguageModel,
  message: string,
  context: CoachContext,
  locale: Locale,
): Promise<CoachResponse> {
  const answer = await generateStructured(model, {
    system: buildSystemPrompt(COACH_PROMPT, locale),
    prompt: buildCoachPrompt(message, context),
    schema: coachResponseSchema,
  });

  return { ...answer, reply: stripMarkdown(answer.reply) };
}
