import { desc, eq } from "drizzle-orm";
import type { ChatRole } from "../../../../src/modules/training/domain/kinds.js";
import type { Database } from "../../../db/database.js";
import { chatMessages } from "../schema.js";

const columns = {
  id: chatMessages.id,
  role: chatMessages.role,
  content: chatMessages.content,
  createdAt: chatMessages.createdAt,
};

/** The latest messages with the coach, oldest first, as a conversation reads. */
export async function recentMessages(db: Database, userId: string, limit = 100) {
  const rows = await db
    .select(columns)
    .from(chatMessages)
    .where(eq(chatMessages.userId, userId))
    .orderBy(desc(chatMessages.createdAt), desc(chatMessages.id))
    .limit(limit);

  return rows.reverse();
}

export async function appendMessages(
  db: Database,
  userId: string,
  programId: number | null,
  messages: { role: ChatRole; content: string }[],
) {
  return db
    .insert(chatMessages)
    .values(messages.map((message) => ({ userId, programId, ...message })))
    .returning(columns);
}

export async function clearMessages(db: Database, userId: string): Promise<void> {
  await db.delete(chatMessages).where(eq(chatMessages.userId, userId));
}
