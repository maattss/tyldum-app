import { zValidator } from "@hono/zod-validator";
import type { z } from "zod";

/** What every signed-in route can read from the context: the caller's user id. */
export type AppEnv = { Variables: { userId: string } };

/** The body of every 422: one or more messages per field, keyed by field path. */
export type ValidationErrorBody = {
  error: "invalid";
  fields: Record<string, string[]>;
};

/**
 * Validate a JSON body, answering 422 with per-field messages when it does not fit.
 */
export const json = <Schema extends z.ZodType>(schema: Schema) =>
  zValidator("json", schema, (result, c) => {
    // `"error" in result` rather than `!result.success`: Vercel type-checks this file
    // without strictNullChecks, where the discriminated union does not narrow.
    if ("error" in result && result.error) {
      const fields: Record<string, string[]> = {};

      for (const issue of result.error.issues) {
        const path = issue.path.join(".") || "_";
        (fields[path] ??= []).push(issue.message);
      }

      return c.json({ error: "invalid", fields } satisfies ValidationErrorBody, 422);
    }
  });

/** A positive integer id from the path, or null. */
export function idFrom(param: string): number | null {
  const id = Number(param);

  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
