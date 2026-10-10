import { z } from "zod";
import { FAULT_IDS } from "./domain/kinds.js";

/** The golf profile as the page saves it: both fields may be left empty. */
export const profileInput = z.object({
  /** World Handicap System index: a "plus" handicap is negative here, e.g. +1.2 is -1.2. */
  handicap: z.number().min(-10).max(54).multipleOf(0.1).nullable(),
  mainFault: z.enum(FAULT_IDS).nullable(),
});

export type ProfileInput = z.infer<typeof profileInput>;
