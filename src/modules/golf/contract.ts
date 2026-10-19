import { z } from "zod";
import { MAX_CARRY, partialsInOrder } from "./domain/bag.js";
import { FAULT_IDS } from "./domain/kinds.js";
import { CAMERA_ANGLES, SWING_PHASES } from "./domain/swing.js";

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

const seconds = z.number().min(0).max(600);
const reading = z.number().min(-1000).max(1000).nullable();

/** A keyframe as a small JPEG data URL; four of them keep a saved swing under 300 kB. */
export const MAX_KEYFRAME_LENGTH = 80_000;

/**
 * A swing analysis as the page saves it. The video stays on the phone; only what was
 * read from it comes here, with `videoKey` to find the video again on the same phone.
 */
export const swingInput = z.object({
  recordedOn: z.iso.date(),
  club: z.string().trim().max(60).nullable(),
  cameraAngle: z.enum(CAMERA_ANGLES),
  phases: z.object({ address: seconds, top: seconds, impact: seconds, finish: seconds }),
  measurements: z.object({
    spineAtAddress: reading,
    spineAtImpact: reading,
    earlyExtension: reading,
    headToTop: reading,
    headToImpact: reading,
    handsOutside: reading,
  }),
  keyframes: z
    .array(
      z.object({
        phase: z.enum(SWING_PHASES),
        image: z.string().startsWith("data:image/jpeg;base64,").max(MAX_KEYFRAME_LENGTH),
      }),
    )
    .max(SWING_PHASES.length),
  notes: z.string().trim().max(1000).default(""),
  videoKey: z.string().max(64).nullable(),
});

export type SwingInput = z.infer<typeof swingInput>;

/** The swing coach's reading of a saved swing. */
export type SwingCoaching = {
  summary: string;
  points: string[];
  drills: { id: string; why: string }[];
};

export const coachSwingInput = z.object({ locale: z.enum(["en", "no"]) });
