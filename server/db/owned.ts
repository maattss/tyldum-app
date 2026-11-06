import { and, eq, type SQL } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import type { Database } from "./database.js";

/** Any table whose rows have an id and an owner, as every module table does. */
type OwnedTable = PgTable & { id: PgColumn; userId: PgColumn };

/** The row with this id, if this user owns it: the filter every single-row query uses. */
export function ownedRow(table: OwnedTable, userId: string, id: number): SQL {
  return and(eq(table.id, id), eq(table.userId, userId))!;
}

/** Whether a row exists and belongs to this user. */
export async function owns(
  db: Database,
  table: OwnedTable,
  userId: string,
  id: number,
): Promise<boolean> {
  const [row] = await db
    .select({ id: table.id })
    .from(table)
    .where(ownedRow(table, userId, id));

  return row !== undefined;
}

/** Delete a user's row; whether there was one to delete. */
export async function deleteOwned(
  db: Database,
  table: OwnedTable,
  userId: string,
  id: number,
): Promise<boolean> {
  const deleted = await db
    .delete(table)
    .where(ownedRow(table, userId, id))
    .returning({ id: table.id });

  return deleted.length > 0;
}
