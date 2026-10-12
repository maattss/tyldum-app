import { z } from "zod";

/** The longest a to-do may be, in characters. */
export const MAX_TODO_LENGTH = 500;

const text = z.string().trim().min(1).max(MAX_TODO_LENGTH);

/** A new to-do. */
export const todoInput = z.object({ text });

/** A change to one: new wording, ticked off, or opened again. */
export const todoUpdate = z
  .object({ text: text.optional(), done: z.boolean().optional() })
  .refine((update) => update.text !== undefined || update.done !== undefined, {
    message: "Nothing to change",
  });

export type TodoInput = z.infer<typeof todoInput>;
export type TodoUpdate = z.infer<typeof todoUpdate>;

/** A to-do as the API sends it; times as ISO strings. */
export type Todo = { id: number; text: string; doneAt: string | null; createdAt: string };
