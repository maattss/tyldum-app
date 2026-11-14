import { type LanguageModel, streamText, tool } from "ai";
import { z } from "zod";
import type { Locale } from "../../../../src/lib/i18n/locale.js";
import {
  MAX_EXERCISES_PER_SESSION,
  plannedExerciseSchema,
} from "../../../../src/modules/training/domain/plan.js";
import type { ChatRole } from "../../../../src/modules/training/domain/kinds.js";
import { describeStacks } from "../../../../src/modules/training/domain/weight-stacks.js";
import { buildSystemPrompt, stripMarkdown, unstringify } from "./prompts.js";

/**
 * The coach answers in text, streamed as it is written, and when the user asks for the
 * program to change, also proposes one session's exercises as they should be afterwards,
 * by calling the "propose" tool. A whole session rather than a diff, so accepting it is a
 * plain replace, and the model, not a keyword list, decides when a change is asked for.
 */
export const coachProposalSchema = z.object({
  summary: z.string().min(1).max(500),
  /** The session's label in the current phase, e.g. "B" or "U1". */
  sessionLabel: z.string().min(1).max(8),
  exercises: z.array(plannedExerciseSchema).min(1).max(MAX_EXERCISES_PER_SESSION),
});

export type CoachProposal = z.infer<typeof coachProposalSchema>;

export type CoachAnswer = { reply: string; proposal?: CoachProposal };

const COACH_PROMPT = `You are the user's training coach, discussing the program below.

The program is a rotation of sessions (A, B, and optional ones like C), not fixed
weekdays: the next session is whichever comes next, whatever the day. Weights follow a
rule: keep the weight until every set makes every rep, then add the exercise's
increment (2.5 kg unless the session lists another; on a cable, a machine or
kettlebells, the next weight up, see MACHINE WEIGHTS). A deload phase eases the weights off and never adds.

Answer their message in plain text.

Only call the "propose" tool when the user is asking for the program to change (injury,
short on time, different exercises, harder or easier), after your answer. Do not propose
a change when they are only asking a question.

When you do propose:
- "sessionLabel" must be a session of the current phase.
- "exercises" is the COMPLETE session as it should look afterwards, in order, not a diff.
  Include the exercises that stay the same, unchanged. For those, the name is enough:
  what you leave out (increment, superset, rest, notes) is kept as it is.
- Every exerciseName must be one from EXERCISE LIBRARY, written exactly as there. If
  nothing there fits, say so in your answer and do not propose.
- At most ${MAX_EXERCISES_PER_SESSION} exercises.
- Weights are kilograms; for pull-ups and chin-ups the weight is what is added to the body.
  For an exercise in MACHINE WEIGHTS, only a weight its stack has.
- Reduce volume before intensity: cut sets and exercises before cutting weight.
- Explain what you changed and why in your answer, before calling the tool.

WHAT YOU REMEMBER

MEMORY is what you have learnt about this user over time: how the lifts are going, what
hurts, what they prefer, their goals. Use it: refer back to it when it matters ("the
shoulder that was sore two weeks ago"), and let it shape what you advise and propose,
so the training adds up to the most progress. RECENT TRAINING beats MEMORY where they
disagree, as it is newer.

SESSION AHEAD

When SESSION AHEAD is given, the user is about to start that session and asks how it
should go today. Look at MEMORY, RECENT TRAINING (how the last sessions went, 1 to 6,
and their notes) and PROGRESS PER LIFT, and adjust today's session for the most
progress: more weight than the rule's where the last sets were easy and the lift is
rising; less volume, or a lighter day, after low ratings or poor notes; a swap while
something hurts; a different approach for a lift stalled for weeks; an exercise that
matters for the goal and was left out lately (PLANNED BUT NOT DONE) brought in, in place
of one done often, so it is not forgotten. Propose the whole
session for that label; the user chooses whether it is for today only or the program.
A weight you give is today's weight to lift (it replaces the rule's suggestion today);
in the program it only sets where an exercise starts. Leave weightKg out where the
rule's weight is right. If nothing needs changing, say so in a sentence or two and do
not propose.

WORKOUT IN PROGRESS

When WORKOUT IN PROGRESS is given, the user is in the middle of that session, writing
between sets. Answer about that workout first, short and practical. A proposal then is
for that session's label, and the user chooses whether it changes today only or the
program too, so do not ask them which. Keep the exercises they have already logged
sets for, unchanged, and change only what is still to do. A weight you give is the
weight to lift today, as before a session.`;

export type CoachContext = {
  programSummary: string;
  sessions: string;
  recentHistory: string;
  /** Every exercise name the user can be given, built-in and their own. */
  library: string[];
  /** Handicap, main fault and the latest swing analysis, in a few lines. */
  golf: string;
  /** The workout the user has open, when they ask from inside it. */
  workout?: string;
  /** What the coach has learnt about the user over time; null before anything. */
  memory?: string | null;
  /** Each lift's estimated one-rep max over the last weeks, and its trend. */
  progress?: string;
  /** The session the user is about to start, when they ask before it. */
  ahead?: string;
  /** What the program asks for that has not been getting done lately. */
  coverage?: string;
  conversation: { role: ChatRole; content: string }[];
};

export function buildCoachPrompt(message: string, context: CoachContext): string {
  const lines = [
    "MEMORY:",
    context.memory ?? "Nothing yet.",
    "",
    "PROGRAM:",
    context.programSummary,
    "",
    "SESSIONS OF THE CURRENT PHASE:",
    context.sessions,
    "",
    "RECENT TRAINING:",
    context.recentHistory,
    "",
    "PROGRESS PER LIFT (last 16 weeks):",
    context.progress ?? "Not given.",
    "",
    "PLANNED BUT NOT DONE (last 4 weeks):",
    context.coverage ?? "Not given.",
    "",
    "EXERCISE LIBRARY:",
    context.library.join(", "),
    "",
    "MACHINE WEIGHTS (what the cable and machine stacks can be set to, and the kettlebells there are):",
    describeStacks(),
    "",
    "GOLF:",
    context.golf,
  ];

  if (context.ahead) {
    lines.push("", "SESSION AHEAD:", context.ahead);
  }

  if (context.workout) {
    lines.push("", "WORKOUT IN PROGRESS:", context.workout);
  }

  if (context.conversation.length > 0) {
    lines.push("", "CONVERSATION SO FAR:");

    for (const turn of context.conversation) {
      lines.push(`${turn.role === "user" ? "User" : "Coach"}: ${turn.content}`);
    }
  }

  lines.push("", "USER MESSAGE:", message);

  return lines.join("\n");
}

/**
 * Ask the coach: each piece of the reply as it is written, then the whole answer with
 * its proposal, if it made one that fits the schema. Throws if the model fails or says
 * nothing at all.
 */
export async function* streamCoach(
  model: LanguageModel,
  message: string,
  context: CoachContext,
  locale: Locale,
): AsyncGenerator<string, CoachAnswer> {
  const result = streamText({
    model,
    system: buildSystemPrompt(COACH_PROMPT, locale),
    prompt: buildCoachPrompt(message, context),
    tools: {
      propose: tool({
        description: "Propose one session's exercises as they should be after the change.",
        inputSchema: coachProposalSchema,
      }),
    },
    // A reply is a few sentences and at most one session; a minute is long enough to wait
    // on a phone, and the cap keeps a runaway answer from costing credits.
    maxOutputTokens: 4000,
    abortSignal: AbortSignal.timeout(60_000),
  });
  let text = "";
  let proposal: CoachProposal | undefined;

  for await (const part of result.fullStream) {
    if (part.type === "text-delta") {
      text += part.text;
      yield part.text;
    } else if (part.type === "tool-call" && part.toolName === "propose") {
      proposal = proposalFrom(part.input);
    } else if (part.type === "error") {
      throw part.error;
    } else if (part.type === "abort") {
      throw new Error("The coach's answer was aborted");
    }
  }

  const reply = stripMarkdown(text) || proposal?.summary;

  if (!reply) {
    throw new Error("The coach said nothing");
  }

  return { reply, proposal };
}

/**
 * The tool's input as a proposal, or none if it does not fit. Claude Haiku 5.5 sometimes
 * sends a field as JSON in a string (see unstringify), which the SDK's own check rejects
 * and hands over as it came.
 */
export function proposalFrom(input: unknown): CoachProposal | undefined {
  let value = input;

  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return undefined;
    }
  }

  const parsed = coachProposalSchema.safeParse(unstringify(value));

  return parsed.success ? parsed.data : undefined;
}
