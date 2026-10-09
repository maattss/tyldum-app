import { inArray, notInArray } from "drizzle-orm";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import { authOrigins, createAuth } from "../server/auth.js";
import { authUsers } from "../server/db/auth-schema.js";
import { getDatabase } from "../server/db/client.js";
import { assets, monthlyFinances } from "../server/db/schema.js";

/**
 * Create the account, since the app itself has no sign-up:
 *
 *   npm run user:create -- --email you@example.com --name "Your Name"
 *
 * Asks for the password without echoing it, so it never appears in the terminal, the shell
 * history or anyone else's hands. Then offers to move data recorded before the switch from
 * Clerk (rows whose user id belongs to no account) to the new one.
 */
const { values } = parseArgs({
  options: { email: { type: "string" }, name: { type: "string" } },
});

if (!values.email || !values.name) {
  console.error('Usage: npm run user:create -- --email you@example.com --name "Your Name"');
  process.exit(1);
}

const secret = process.env.BETTER_AUTH_SECRET;

if (!secret) {
  console.error("BETTER_AUTH_SECRET is not set; run `vercel env pull .env.local --yes`.");
  process.exit(1);
}

const db = getDatabase();
const password = await ask("Password (at least 12 characters): ", { hidden: true });

if ((await ask("Repeat the password: ", { hidden: true })) !== password) {
  console.error("The passwords do not match. Nothing was created.");
  process.exit(1);
}

const auth = createAuth({ database: db, secret, allowSignUp: true, ...authOrigins({}) });
const { user } = await auth.api.signUpEmail({
  body: { email: values.email, name: values.name, password },
});

console.log(`Created ${user.email}.`);

// Rows recorded under Clerk carry a user id that no Better Auth account has.
const accountIds = db.select({ id: authUsers.id }).from(authUsers);
const orphans = [
  ...new Set(
    [
      ...(await db
        .selectDistinct({ userId: assets.userId })
        .from(assets)
        .where(notInArray(assets.userId, accountIds))),
      ...(await db
        .selectDistinct({ userId: monthlyFinances.userId })
        .from(monthlyFinances)
        .where(notInArray(monthlyFinances.userId, accountIds))),
    ].map((row) => row.userId),
  ),
];

if (orphans.length === 0) {
  process.exit(0);
}

console.log(`\nFound data from ${orphans.length} earlier sign-in(s): ${orphans.join(", ")}`);

if ((await ask(`Move it all to ${user.email}? [y/N] `)).trim().toLowerCase() !== "y") {
  console.log("Left as it was.");
  process.exit(0);
}

await db.transaction(async (tx) => {
  await tx.update(assets).set({ userId: user.id }).where(inArray(assets.userId, orphans));
  await tx
    .update(monthlyFinances)
    .set({ userId: user.id })
    .where(inArray(monthlyFinances.userId, orphans));
});

console.log("Moved. It is all there when you sign in.");
process.exit(0);

/** Read one line from the terminal, optionally without echoing what is typed. */
function ask(question: string, { hidden = false } = {}): Promise<string> {
  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: true,
  });

  if (hidden) {
    // readline echoes through _writeToOutput; printing nothing but the prompt hides input.
    const output = terminal as unknown as { _writeToOutput: (text: string) => void };
    output._writeToOutput = (text) => {
      if (text.includes(question)) {
        process.stdout.write(question);
      }
    };
  }

  return new Promise((resolve) =>
    terminal.question(question, (answer) => {
      terminal.close();

      if (hidden) {
        process.stdout.write("\n");
      }

      resolve(answer);
    }),
  );
}
