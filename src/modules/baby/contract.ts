import { z } from "zod";

/** The due date, as a calendar day ("2027-06-07"). */
export const dueDateInput = z.object({ dueDate: z.iso.date() });

export type DueDateInput = z.infer<typeof dueDateInput>;

/** What the API sends: null until a due date has been set. */
export type Pregnancy = { dueDate: string | null };
