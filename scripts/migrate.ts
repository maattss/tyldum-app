import { execFileSync } from "node:child_process";
import { migrationDecision } from "./migrate-decision.ts";

/**
 * Run by `vercel-build` before the app is built: apply migrations when it is safe to.
 * See migrationDecision for when that is.
 */
const decision = migrationDecision(process.env);

if (decision.migrate) {
  execFileSync("npx", ["drizzle-kit", "migrate"], { stdio: "inherit" });
} else {
  console.warn(`Skipping migrations: ${decision.reason}.`);
}
