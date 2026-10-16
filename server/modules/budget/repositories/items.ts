import { and, eq } from "drizzle-orm";
import type { z } from "zod";
import type { budgetItemInput } from "../../../../src/modules/budget/contract.js";
import type { BudgetItem } from "../../../../src/modules/budget/domain/budget-items.js";
import type { Database } from "../../../db/database.js";
import { budgetItems } from "../schema.js";

/** The input after the schema has filled in its defaults and dropped a stray category. */
type ItemInput = z.output<typeof budgetItemInput>;

const columns = {
  id: budgetItems.id,
  name: budgetItems.name,
  kind: budgetItems.kind,
  category: budgetItems.category,
  amountOre: budgetItems.amountOre,
  cadence: budgetItems.cadence,
  startYear: budgetItems.startYear,
  startMonth: budgetItems.startMonth,
  endYear: budgetItems.endYear,
  endMonth: budgetItems.endMonth,
  payslip: budgetItems.payslip,
  rentalUnitId: budgetItems.rentalUnitId,
};

function toItem(row: Awaited<ReturnType<typeof selectItems>>[number]): BudgetItem {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    category: row.category,
    amountOre: row.amountOre,
    cadence: row.cadence,
    payslip: row.payslip,
    rentalUnitId: row.rentalUnitId,
    start: { year: row.startYear, month: row.startMonth },
    end:
      row.endYear === null || row.endMonth === null
        ? null
        : { year: row.endYear, month: row.endMonth },
  };
}

function toRow(input: ItemInput) {
  return {
    name: input.name,
    kind: input.kind,
    category: input.category,
    amountOre: input.amountOre,
    cadence: input.cadence,
    startYear: input.start.year,
    startMonth: input.start.month,
    endYear: input.end?.year ?? null,
    endMonth: input.end?.month ?? null,
    payslip: input.payslip,
    rentalUnitId: input.rentalUnitId,
  };
}

const selectItems = (db: Database, userId: string) =>
  db.select(columns).from(budgetItems).where(eq(budgetItems.userId, userId));

/** Every fixed item the user has, in no particular order; the pages sort them. */
export async function listItems(db: Database, userId: string): Promise<BudgetItem[]> {
  return (await selectItems(db, userId)).map(toItem);
}

export async function createItem(
  db: Database,
  userId: string,
  input: ItemInput,
): Promise<BudgetItem> {
  const [row] = await db
    .insert(budgetItems)
    .values({ userId, ...toRow(input) })
    .returning(columns);

  return toItem(row!);
}

/** Replace an item's settings; null if the user has no such item. */
export async function updateItem(
  db: Database,
  userId: string,
  id: number,
  input: ItemInput,
): Promise<BudgetItem | null> {
  const [row] = await db
    .update(budgetItems)
    .set(toRow(input))
    .where(and(eq(budgetItems.id, id), eq(budgetItems.userId, userId)))
    .returning(columns);

  return row ? toItem(row) : null;
}

/** Whether the user had such an item to delete. */
export async function deleteItem(db: Database, userId: string, id: number): Promise<boolean> {
  const deleted = await db
    .delete(budgetItems)
    .where(and(eq(budgetItems.id, id), eq(budgetItems.userId, userId)))
    .returning({ id: budgetItems.id });

  return deleted.length > 0;
}
