import { and, eq, inArray } from "drizzle-orm";
import type { z } from "zod";
import type { rentalEventInput, rentalUnitInput } from "../../../../src/modules/budget/contract.js";
import type { RentalEvent, RentalUnit } from "../../../../src/modules/budget/domain/rental.js";
import type { Database } from "../../../db/database.js";
import { assets, rentalEvents, rentalUnits } from "../schema.js";

type UnitInput = z.output<typeof rentalUnitInput>;
type EventInput = z.output<typeof rentalEventInput>;

export type RentalSaveResult = "saved" | "not_found" | "wrong_asset";

const unitColumns = {
  id: rentalUnits.id,
  name: rentalUnits.name,
  propertyAssetId: rentalUnits.propertyAssetId,
  mortgageAssetId: rentalUnits.mortgageAssetId,
};

const eventColumns = {
  id: rentalEvents.id,
  unitId: rentalEvents.unitId,
  year: rentalEvents.year,
  month: rentalEvents.month,
  kind: rentalEvents.kind,
  amountOre: rentalEvents.amountOre,
  note: rentalEvents.note,
};

/** Every rental unit the user has, with what happened in them, oldest event first. */
export async function listRentals(
  db: Database,
  userId: string,
): Promise<{ units: RentalUnit[]; events: RentalEvent[] }> {
  const units = await db
    .select(unitColumns)
    .from(rentalUnits)
    .where(eq(rentalUnits.userId, userId))
    .orderBy(rentalUnits.id);
  const events =
    units.length === 0
      ? []
      : await db
          .select(eventColumns)
          .from(rentalEvents)
          .where(
            inArray(
              rentalEvents.unitId,
              units.map((unit) => unit.id),
            ),
          )
          .orderBy(rentalEvents.year, rentalEvents.month, rentalEvents.id);

  return { units, events };
}

/** Whether the unit is one of the user's. */
export async function ownsUnit(db: Database, userId: string, unitId: number): Promise<boolean> {
  const [row] = await db
    .select({ id: rentalUnits.id })
    .from(rentalUnits)
    .where(and(eq(rentalUnits.id, unitId), eq(rentalUnits.userId, userId)));

  return row !== undefined;
}

/**
 * Whether the property is the user's own property and the loan their own mortgage or
 * loan; either may be left out.
 */
async function assetsFit(db: Database, userId: string, input: UnitInput): Promise<boolean> {
  const wanted = [input.propertyAssetId, input.mortgageAssetId].filter(
    (id): id is number => id !== null,
  );

  if (wanted.length === 0) {
    return true;
  }

  const rows = await db
    .select({ id: assets.id, type: assets.type })
    .from(assets)
    .where(and(inArray(assets.id, wanted), eq(assets.userId, userId)));
  const typeOf = (id: number | null) => rows.find((row) => row.id === id)?.type;

  return (
    (input.propertyAssetId === null || typeOf(input.propertyAssetId) === "property") &&
    (input.mortgageAssetId === null ||
      ["mortgage", "loan"].includes(typeOf(input.mortgageAssetId) ?? ""))
  );
}

export async function createUnit(
  db: Database,
  userId: string,
  input: UnitInput,
): Promise<RentalUnit | "wrong_asset"> {
  if (!(await assetsFit(db, userId, input))) {
    return "wrong_asset";
  }

  const [row] = await db
    .insert(rentalUnits)
    .values({ userId, ...input })
    .returning(unitColumns);

  return row!;
}

export async function updateUnit(
  db: Database,
  userId: string,
  unitId: number,
  input: UnitInput,
): Promise<RentalUnit | "not_found" | "wrong_asset"> {
  if (!(await ownsUnit(db, userId, unitId))) {
    return "not_found";
  }

  if (!(await assetsFit(db, userId, input))) {
    return "wrong_asset";
  }

  const [row] = await db
    .update(rentalUnits)
    .set(input)
    .where(eq(rentalUnits.id, unitId))
    .returning(unitColumns);

  return row!;
}

/** Delete a unit and its events; its items stay, as the household's own. */
export async function deleteUnit(db: Database, userId: string, unitId: number): Promise<boolean> {
  const deleted = await db
    .delete(rentalUnits)
    .where(and(eq(rentalUnits.id, unitId), eq(rentalUnits.userId, userId)))
    .returning({ id: rentalUnits.id });

  return deleted.length > 0;
}

export async function addEvent(
  db: Database,
  userId: string,
  unitId: number,
  input: EventInput,
): Promise<RentalEvent | null> {
  if (!(await ownsUnit(db, userId, unitId))) {
    return null;
  }

  const [row] = await db
    .insert(rentalEvents)
    .values({ unitId, ...input })
    .returning(eventColumns);

  return row!;
}

export async function deleteEvent(
  db: Database,
  userId: string,
  unitId: number,
  eventId: number,
): Promise<boolean> {
  if (!(await ownsUnit(db, userId, unitId))) {
    return false;
  }

  const deleted = await db
    .delete(rentalEvents)
    .where(and(eq(rentalEvents.id, eventId), eq(rentalEvents.unitId, unitId)))
    .returning({ id: rentalEvents.id });

  return deleted.length > 0;
}
