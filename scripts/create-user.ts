import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import { claimData, orphanedUserIds } from "../server/accounts/claim.js";
import { authOrigins, createAuth } from "../server/auth.js";
import { getDatabase } from "../server/db/client.js";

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

// One reader for every question: separate ones on the same stdin can swallow each other's
// input. While a hidden question is open, typed characters are not echoed.
const terminal = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
let hideInput = false;
const echo = terminal as unknown as { _writeToOutput: (text: string) => void };
const writeToOutput = echo._writeToOutput.bind(terminal);
echo._writeToOutput = (text) => {
  if (!hideInput) {
    writeToOutput(text);
  }
};

function ask(question: string, { hidden = false } = {}): Promise<string> {
  process.stdout.write(question);
  hideInput = hidden;

  return new Promise((resolve) =>
    terminal.question("", (answer) => {
      hideInput = false;

      if (hidden) {
        process.stdout.write("\n");
      }

      resolve(answer);
    }),
  );
}

const db = getDatabase();
const password = await ask("Password (at least 12 characters): ", { hidden: true });

if ((await ask("Repeat the password: ", { hidden: true })) !== password) {
  console.error("The passwords do not match. Nothing was created.");
  process.exit(1);
}

const auth = createAuth({ database: db, secret, allowSignUp: true, ...authOrigins({}) });

let userId: string;

try {
  const { user } = await auth.api.signUpEmail({
    body: { email: values.email, name: values.name, password },
  });

  userId = user.id;
  console.log(`Created ${user.email}.`);
} catch (error) {
  // Too short a password, or an email that already has an account.
  console.error(`Not created: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

const orphans = await orphanedUserIds(db);

if (orphans.length > 0) {
  console.log(`\nFound data recorded before this account: ${orphans.join(", ")}`);

  if ((await ask(`Move it all to ${values.email}? [y/N] `)).trim().toLowerCase() === "y") {
    await claimData(db, orphans, userId);
    console.log("Moved. It is all there when you sign in.");
  } else {
    console.log("Left as it was.");
  }
}

terminal.close();
process.exit(0);
