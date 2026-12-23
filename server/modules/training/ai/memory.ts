import type { LanguageModel } from "ai";
import { z } from "zod";
import type { Locale } from "../../../../src/lib/i18n/locale.js";
import { MAX_MEMORY_LENGTH } from "../../../../src/modules/training/contract.js";
import { generateStructured, stripMarkdown } from "./prompts.js";

const memorySchema = z.object({ memory: z.string().min(1).max(MAX_MEMORY_LENGTH) });

const MEMORY_PROMPT = `You keep the training coach's memory of one user, inside
tyldum.app. The memory is what the coach knows beyond the last few workouts and
messages, so it can steer the next sessions for the most progress over months.

You get the memory as it is and one new thing that happened: a finished workout or an
exchange with the coach. Rewrite the memory with it folded in, and give it back whole.

Keep it in these sections, as short lines starting with "- ", and leave out a section
with nothing in it:

Lifts: per main exercise, the best recent top set, the trend (rising, stalled since
when, dropping) and what is planned next.
Runs: per kind of run, the latest time, distance and pace, and how it is going.
Body: what hurts or has hurt, since when, what was swapped or avoided for it, and
whether it is getting better. Drop it once it has been fine for a few weeks.
How sessions go: patterns in effort, energy and sleep, and how they relate to results.
Preferences: what the user likes, dislikes, has asked for or turned down, and why.
Goals and dates: what they are training for, and when.

Rules:
- Facts from what you are given only; never invent a number or a reason.
- Newer replaces older when they disagree; keep dates (YYYY-MM-DD) on what changes.
- Keep it under ${MAX_MEMORY_LENGTH} characters: merge and drop what no longer matters
  rather than growing a log.
- The user reads and corrects this memory: plain words, no Markdown beyond the "- "
  lines and the section names.`;

/**
 * The memory with one more workout or exchange folded in, written by the model. The
 * coach reads it in every prompt instead of an ever longer history.
 */
export async function updateMemory(
  model: LanguageModel,
  { memory, event, locale }: { memory: string | null; event: string; locale: Locale },
): Promise<string> {
  const answer = await generateStructured(model, {
    system: `${MEMORY_PROMPT}\n\nLANGUAGE\n\n${
      locale === "no"
        ? 'Write in Norwegian (bokmål), with the sections named "Løft", "Løping", "Kroppen", "Hvordan øktene går", "Preferanser" and "Mål og datoer".'
        : "Write in English, with the sections named as above."
    } Exercise names as the user's log has them.`,
    prompt: ["MEMORY SO FAR:", memory ?? "Nothing yet.", "", "NEW:", event].join("\n"),
    schema: memorySchema,
  });

  return stripMarkdown(answer.memory).trim();
}
