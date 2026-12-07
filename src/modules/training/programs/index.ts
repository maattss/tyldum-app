import { season2026 } from "./season-2026.js";
import type { ProgramDefinition } from "./types.js";
import { winter2026 } from "./winter-2026.js";
import { winter2027 } from "./winter-2027.js";

/** Every program definition, by slug, for `npm run training:load`. */
export const PROGRAMS: ProgramDefinition[] = [season2026, winter2026, winter2027];

export function programBySlug(slug: string): ProgramDefinition | undefined {
  return PROGRAMS.find((program) => program.slug === slug);
}

export type { ProgramDefinition } from "./types.js";
