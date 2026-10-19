import type { LanguageModel } from "ai";
import { z } from "zod";
import type { Locale } from "../../../src/lib/i18n/locale.js";
import type { SwingInput } from "../../../src/modules/golf/contract.js";
import { DRILLS } from "../../../src/modules/golf/content/drills.js";
import { faultById } from "../../../src/modules/golf/content/faults.js";
import type { FaultId } from "../../../src/modules/golf/domain/kinds.js";
import { SIGN_LINES } from "../../../src/modules/golf/domain/swing.js";
// The training coach's helpers: a forced "respond" tool for structured answers, and
// Markdown stripped from what the model writes anyway.
import { generateStructured, stripMarkdown } from "../training/ai/prompts.js";

/**
 * The swing coach's model, through AI Gateway like the training coach's. Claude Sonnet
 * 5.5 rather than Haiku: it looks at four keyframes as well as the numbers, and a swing
 * is read once, not chatted about, so the slower, dearer model is worth it.
 */
export const GOLF_MODEL = "anthropic/claude-sonnet-5.5";

export const swingCoachingSchema = z.object({
  /** What the swing shows, in two or three sentences. */
  summary: z.string().min(1).max(800),
  /** One to four things to work on or keep, most important first. */
  points: z.array(z.string().min(1).max(400)).min(1).max(4),
  /** Drills from the library, by id, with why each one. */
  drills: z
    .array(z.object({ id: z.string().min(1).max(60), why: z.string().min(1).max(300) }))
    .max(3),
});

export type { SwingCoaching } from "../../../src/modules/golf/contract.js";

const SYSTEM = `You are an experienced golf coach inside tyldum.app, a personal app, looking at
one of the user's swings. The user is right-handed.

OUTPUT FORMAT

Plain text only, never Markdown. Short sentences; this is read on a phone at the range.

WHAT YOU ARE GIVEN

- Four keyframes from the video (address, top, impact, finish), small JPEGs with the
  body's lines drawn by pose estimation.
- Measurements read from the body's landmarks, with how far each can be trusted.
- The user's handicap, main fault, the club and their own notes, when they gave them.
- The drill library, by id.

HOW TO COACH

- Lead with what matters most for the user's main fault. Say plainly when a measurement
  is within normal range; do not invent a problem to have something to say.
- The measurements are signs, not launch-monitor numbers. Video does not see the club
  face, the club's true path or the strike, and the body's turn is not measured. Never
  state those as facts; you may say what the keyframes suggest, and say it is a guess.
- The landmarks wobble: a few centimetres and a few degrees are noise. The lines a coach
  would use are given with the numbers.
- Recommend at most three drills, only from DRILL LIBRARY by id, each with one sentence
  on why it fits this swing. None if nothing fits.
- Be encouraging and concrete: one change at a time beats a list of ten.`;

function trust(cm: number | null, unit: string): string {
  return cm === null ? "not measured from this camera angle" : `${Math.round(cm)} ${unit}`;
}

export type SwingForCoach = Pick<
  SwingInput,
  "recordedOn" | "club" | "cameraAngle" | "measurements" | "notes" | "keyframes"
>;

export function buildSwingPrompt(
  swing: SwingForCoach,
  profile: { handicap: number | null; mainFault: FaultId | null },
): string {
  const m = swing.measurements;
  const fault = profile.mainFault ? faultById(profile.mainFault) : undefined;
  const lines = [
    "PLAYER:",
    `Handicap: ${profile.handicap ?? "not given"}. Main fault: ${fault ? fault.name.en : "not given"}.`,
    ...(fault
      ? [`Likely causes of that fault: ${fault.causes.map((cause) => cause.name.en).join("; ")}.`]
      : []),
    "",
    "SWING:",
    `Recorded ${swing.recordedOn}, filmed ${swing.cameraAngle === "down_the_line" ? "down the line (from behind)" : "face on"}, club: ${swing.club ?? "not given"}.`,
    `Notes from the player: ${swing.notes || "none"}.`,
    "",
    "MEASUREMENTS (from the body's landmarks):",
    `- Spine angle (forward bend) at address: ${trust(m.spineAtAddress, "°")}; at impact: ${trust(m.spineAtImpact, "°")}. Losing ${SIGN_LINES.spineLost}° or more is standing up. ±1° between readings.`,
    `- Hips toward the ball, address to impact: ${trust(m.earlyExtension, "cm")}. More than ${SIGN_LINES.earlyExtension} cm is early extension. ±1 cm.`,
    `- Head movement to the top: ${trust(m.headToTop, "cm")}; to impact: ${trust(m.headToImpact, "cm")}. More than ${SIGN_LINES.headToImpact} cm by impact matters. ±1 cm.`,
    `- Hands outside on the way down (between shoulder and hip height, positive is further from the body than on the way up): ${trust(m.handsOutside, "cm")}. More than ${SIGN_LINES.handsOutside} cm is over the top. ±3 cm.`,
    "",
    `KEYFRAMES: ${swing.keyframes.map((frame) => frame.phase).join(", ") || "none"}, in that order after this text.`,
    "",
    "DRILL LIBRARY (id: name, what it trains):",
    ...DRILLS.map((drill) => `${drill.id}: ${drill.name.en}, ${drill.goal.en}`),
  ];

  return lines.join("\n");
}

export async function coachSwing(
  model: LanguageModel,
  swing: SwingForCoach,
  profile: { handicap: number | null; mainFault: FaultId | null },
  locale: Locale,
): Promise<z.infer<typeof swingCoachingSchema>> {
  const answer = await generateStructured(model, {
    // Language last, for recency; bokmål by name, as "Norwegian" invites nynorsk too.
    system: `${SYSTEM}\n\nLANGUAGE\n\nWrite everything in ${locale === "no" ? "Norwegian (bokmål)" : "English"}. Drill ids stay as they are.`,
    prompt: buildSwingPrompt(swing, profile),
    schema: swingCoachingSchema,
    images: swing.keyframes.map((frame) => frame.image),
  });
  const known = new Set(DRILLS.map((drill) => drill.id));

  return {
    summary: stripMarkdown(answer.summary),
    points: answer.points.map(stripMarkdown),
    // A drill the library does not have would be a dead link; it is dropped.
    drills: answer.drills
      .filter((drill) => known.has(drill.id))
      .map((drill) => ({ ...drill, why: stripMarkdown(drill.why) })),
  };
}
