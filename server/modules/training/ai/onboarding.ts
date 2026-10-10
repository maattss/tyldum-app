import type { LanguageModel } from "ai";
import { z } from "zod";
import type { Locale } from "../../../../src/lib/i18n/locale.js";
import { buildSystemPrompt, generateStructured, stripMarkdown } from "./prompts.js";

/**
 * The conversation that leads to a first program: the model asks what it needs, then
 * offers a preview. Accepting the preview creates the program from what the user said.
 */

export const programPreviewSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  daysPerWeek: z.number().int().min(1).max(7),
  duration: z.string().min(1),
  focus: z.string().min(1),
  sampleWorkouts: z.array(z.string().min(1)).default([]),
});

export const onboardingResponseSchema = z.object({
  response: z.string().min(1),
  programPreview: programPreviewSchema.optional(),
});

const withPreviewSchema = onboardingResponseSchema.extend({ programPreview: programPreviewSchema });

export type ProgramPreview = z.infer<typeof programPreviewSchema>;
export type OnboardingResponse = z.infer<typeof onboardingResponseSchema>;

const ONBOARDING_PROMPT = `You are helping a user create their training program through a natural conversation.

Your goal:
- Ask one concise follow-up question if important details are missing.
- When you have enough context, provide a concrete program preview.
- If the user explicitly asks for a proposal now, provide one immediately.

Information priority:
1. Training goal
2. Training frequency
3. Session duration
4. Experience level
5. Exercise preferences and equipment access
6. Injuries or constraints
7. Optional personal context
8. Timeline or event

Rules:
- Keep the response practical and concise.
- Return only the fields defined by the schema.
- If you provide programPreview, make it complete and realistic.`;

function normalizePreview(preview: ProgramPreview): ProgramPreview {
  return {
    name: preview.name.trim() || "Personal program",
    description: preview.description.trim() || "A training plan made for you",
    daysPerWeek: Math.min(7, Math.max(1, Math.round(preview.daysPerWeek))),
    duration: preview.duration.trim() || "4 weeks",
    focus: preview.focus.trim() || "General fitness",
    sampleWorkouts: preview.sampleWorkouts
      .map((workout) => workout.trim())
      .filter(Boolean)
      .slice(0, 8),
  };
}

/**
 * The primary answer, or its text with the fallback's preview when the primary has none
 * (the second call that forcing a preview makes).
 */
export function resolveOnboardingResponse(
  primary: OnboardingResponse,
  fallback?: OnboardingResponse,
): OnboardingResponse {
  const response = stripMarkdown(primary.response) || stripMarkdown(fallback?.response ?? "");
  const preview = primary.programPreview ?? fallback?.programPreview;

  return preview ? { response, programPreview: normalizePreview(preview) } : { response };
}

export type OnboardingTurn = { role: "user" | "assistant"; content: string };

export async function onboardingReply(
  model: LanguageModel,
  {
    message,
    history,
    forcePreview,
  }: { message: string; history: OnboardingTurn[]; forcePreview: boolean },
  locale: Locale,
): Promise<OnboardingResponse> {
  const system = buildSystemPrompt(ONBOARDING_PROMPT, locale);
  const conversation = history
    .slice(-8)
    .map((turn) => `${turn.role === "user" ? "User" : "Assistant"}: ${turn.content}`)
    .join("\n\n");
  const prompt = `${conversation}\n\nUser: ${message}\n\nAssistant:`;
  const primary = await generateStructured(model, {
    system,
    prompt,
    schema: onboardingResponseSchema,
  });

  if (!forcePreview || primary.programPreview) {
    return resolveOnboardingResponse(primary);
  }

  const fallback = await generateStructured(model, {
    system,
    prompt: `${prompt}\n\nGenerate a complete program preview now based on the conversation.`,
    schema: withPreviewSchema,
  });

  return resolveOnboardingResponse(primary, fallback);
}
