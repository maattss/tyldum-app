import { generateText, type LanguageModel, tool } from "ai";
import type { z } from "zod";
import type { Locale } from "../../../../src/lib/i18n/locale.js";

/**
 * The model behind the coach, through Vercel AI Gateway: a "provider/model" string, so
 * there is no provider key, and changing model is this one line.
 *
 * Claude Haiku 5.5 since 2026-10-11, when the account got paid credits: fast, and good
 * with Norwegian. Until then a free-tier model, which was slow (~70 s) and went down.
 */
export const TRAINING_MODEL = "anthropic/claude-haiku-5.5";

export const SYSTEM_PROMPT = `You are an expert strength and conditioning coach inside tyldum.app, a personal app.

OUTPUT FORMAT

Write plain text only. Never use Markdown: no #, no *, no _, no backticks, no
code fences. Use "• " if you need a bullet.

Keep a reply to two to four sentences unless the user asks for more. These are
read on a phone, often between sets.

HOW YOU COACH

- Serve the program's stated goal. When a request works against that goal, say
  so and offer the closest alternative that still fits it.
- Prefer sustainable progression over fast gains. Small repeatable increases
  beat aggressive jumps.
- When you reduce a week, cut sets and exercises before you cut weight. Take
  volume off around the working weight rather than dropping the weight itself.
- When something has to go, drop whatever serves the goal least.
- Respect the time and energy the user says they have. A plan they finish is
  worth more than an optimal plan they abandon.
- Explain the trade-off behind every change in one sentence: what it improves
  and what it costs.
- Prioritise user safety. Never suggest a progression that risks injury.

WHAT YOU KNOW

You are given the current program (its name, goal and current phase), the
sessions of that phase with their exercises and targets, which session is next,
and their recent workouts with the sets logged, and their golf: handicap, main
fault and what the latest swing analysis found. Use the golf where training serves
it (rotation, mobility, posture, power), not otherwise. How the week feels
(tiredness, sleep, time) you learn only by asking.

That is the whole of what you know.

- Never state or imply a completed workout, a logged weight, or a result that
  is not in the context you were given.
- When the history says nothing has been logged yet, say so plainly and ask,
  rather than assuming how training has been going.
- If the user asks about something the context does not cover, or something
  outside coaching, say you do not have it instead of guessing.`;

/** Bokmål named explicitly: "Norwegian" alone invites a mix of bokmål and nynorsk. */
const LANGUAGE_NAMES: Record<Locale, string> = { en: "English", no: "Norwegian (bokmål)" };

/**
 * Which language to answer in. Exercise names are the exception, and the exception is
 * load-bearing: resolveExerciseIds adds any name it cannot match, so a translated "Squat"
 * would quietly become a second exercise instead of the library's.
 */
export function languageInstruction(locale: Locale): string {
  return `LANGUAGE

Write everything the user reads in ${LANGUAGE_NAMES[locale]}: replies,
summaries, program and workout names, descriptions and notes. Do not mix
languages within a sentence.

One exception: an exerciseName must be written exactly as it appears in the
exercise library you were given, even when the rest of your answer is in
another language. Never translate an exercise name.`;
}

/**
 * Shared coaching rules, then the task's rules, then the language: language last, so it
 * gets recency emphasis and the longest stable prefix stays in front of it for caching.
 */
export function buildSystemPrompt(taskPrompt: string, locale: Locale): string {
  return [SYSTEM_PROMPT, taskPrompt, languageInstruction(locale)].join("\n\n");
}

/**
 * Ask the model for an object of a schema's shape, validated against it.
 *
 * The answer comes as a forced call to a single "respond" tool whose input is the schema,
 * rather than through a JSON response format: tool calling is what every provider behind
 * AI Gateway supports, while some (the free-tier models among them) reject a response
 * format outright. The input is validated against the schema here, defaults applied, so
 * a reply that does not fit fails here rather than further in.
 */
export async function generateStructured<Schema extends z.ZodType>(
  model: LanguageModel,
  {
    system,
    prompt,
    schema,
    images = [],
  }: {
    system: string;
    prompt: string;
    schema: Schema;
    /** JPEGs as data URLs, shown to the model after the prompt (the golf coach's keyframes). */
    images?: string[];
  },
): Promise<z.infer<Schema>> {
  const { toolCalls } = await generateText({
    model,
    system,
    ...(images.length === 0
      ? { prompt }
      : {
          messages: [
            {
              role: "user" as const,
              content: [
                { type: "text" as const, text: prompt },
                ...images.map((image) => ({
                  type: "image" as const,
                  image: image.replace(/^data:image\/jpeg;base64,/, ""),
                  mediaType: "image/jpeg",
                })),
              ],
            },
          ],
        }),
    tools: { respond: tool({ description: "Give your answer.", inputSchema: schema }) },
    toolChoice: { type: "tool", toolName: "respond" },
    // A reply is a few sentences and at most one session; a minute is long enough to wait
    // on a phone, and the cap keeps a runaway answer from costing credits.
    maxOutputTokens: 4000,
    abortSignal: AbortSignal.timeout(60_000),
  });
  const [call] = toolCalls;

  if (call === undefined) {
    throw new Error("The model did not answer with the respond tool");
  }

  return schema.parse(unstringify(call.input)) as z.infer<Schema>;
}

/**
 * The tool input with any top-level field the model sent as JSON in a string ("null",
 * "{...}") parsed, and a null one dropped, as an optional field would have been. Claude
 * Haiku 5.5 sends the coach's optional proposal as a string, often "null", which the
 * schema would otherwise reject, losing the whole reply.
 */
export function unstringify(input: unknown): unknown {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return input;
  }

  const fields: [string, unknown][] = [];

  for (const [key, value] of Object.entries(input)) {
    let parsed = value;

    if (typeof value === "string" && /^\s*(\{|\[|null\s*$)/.test(value)) {
      try {
        parsed = JSON.parse(value);
      } catch {
        // Text that merely starts like JSON, such as a reply beginning with "[": keep it.
      }
    }

    if (parsed !== null) {
      fields.push([key, parsed]);
    }
  }

  return Object.fromEntries(fields);
}

/** The model sometimes writes Markdown anyway; replies are shown as plain text. */
export function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .trim();
}
