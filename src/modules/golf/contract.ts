import { z } from "zod";
import { MAX_CARRY, partialsInOrder } from "./domain/bag.js";
import { FAULT_IDS } from "./domain/kinds.js";

/** The golf profile as the page saves it: both fields may be left empty. */
export const profileInput = z.object({
  /** World Handicap System index: a "plus" handicap is negative here, e.g. +1.2 is -1.2. */
  handicap: z.number().min(-10).max(54).multipleOf(0.1).nullable(),
  mainFault: z.enum(FAULT_IDS).nullable(),
});

export type ProfileInput = z.infer<typeof profileInput>;

const metres = z.number().int().min(1).max(MAX_CARRY);

/** One club as the bag saves it; a wedge also has its half and three-quarter carry. */
export const clubInput = z
  .object({
    id: z.string().min(1).max(40),
    name: z.string().trim().min(1).max(60),
    model: z.string().trim().max(80),
    carry: metres.nullable(),
    half: metres.nullable().optional(),
    threeQuarter: metres.nullable().optional(),
  })
  .refine(partialsInOrder, { message: "Half, three-quarter and full swing go up in that order" });

/** The whole bag, saved at once; the server puts it in order. */
export const bagInput = z.object({
  clubs: z
    .array(clubInput)
    .max(20)
    .refine((clubs) => new Set(clubs.map((club) => club.id)).size === clubs.length, {
      message: "Each club needs its own id",
    }),
});

export type BagInput = z.infer<typeof bagInput>;
