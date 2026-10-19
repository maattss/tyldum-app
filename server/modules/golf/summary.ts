import { desc, eq } from "drizzle-orm";
import { faultById } from "../../../src/modules/golf/content/faults.js";
import type { SwingCoaching, SwingInput } from "../../../src/modules/golf/contract.js";
import type { FaultId } from "../../../src/modules/golf/domain/kinds.js";
import { swingSigns } from "../../../src/modules/golf/domain/swing.js";
import type { Database } from "../../db/database.js";
import { golfProfiles, golfSwings } from "./schema.js";

type LatestSwing = {
  recordedOn: string;
  club: string | null;
  measurements: SwingInput["measurements"];
  coaching: SwingCoaching | null;
};

const SIGN_NAMES = {
  over_the_top: "over the top",
  early_extension: "early extension",
  posture_lost: "standing up through impact",
  head_moves: "head moving a lot",
} as const;

/**
 * The user's golf in a few lines, for the training coach: handicap, main fault and what
 * the latest swing analysis found. Pure, so the wording can be tested without a database.
 */
export function describeGolf(
  profile: { handicap: number | null; mainFault: FaultId | null } | undefined,
  latest: LatestSwing | undefined,
): string {
  if (profile === undefined && latest === undefined) {
    return "No golf profile or swings yet.";
  }

  const fault = profile?.mainFault ? faultById(profile.mainFault) : undefined;
  const lines = [
    `Handicap ${profile?.handicap ?? "not given"}, main fault: ${fault ? fault.name.en : "not given"}.`,
  ];

  if (latest) {
    const signs = swingSigns(latest.measurements).map((sign) => SIGN_NAMES[sign.id]);

    lines.push(
      `Latest swing analysed ${latest.recordedOn}${latest.club ? ` (${latest.club})` : ""}: ${signs.length > 0 ? signs.join(", ") : "nothing past a coach's line"}.`,
    );

    if (latest.coaching) {
      lines.push(`The swing coach said: ${latest.coaching.summary}`);
    }
  }

  return lines.join("\n");
}

export async function golfSummary(db: Database, userId: string): Promise<string> {
  const [[profile], [latest]] = await Promise.all([
    db
      .select({ handicap: golfProfiles.handicap, mainFault: golfProfiles.mainFault })
      .from(golfProfiles)
      .where(eq(golfProfiles.userId, userId)),
    db
      .select({
        recordedOn: golfSwings.recordedOn,
        club: golfSwings.club,
        measurements: golfSwings.measurements,
        coaching: golfSwings.coaching,
      })
      .from(golfSwings)
      .where(eq(golfSwings.userId, userId))
      .orderBy(desc(golfSwings.recordedOn), desc(golfSwings.id))
      .limit(1),
  ]);

  return describeGolf(profile, latest);
}
