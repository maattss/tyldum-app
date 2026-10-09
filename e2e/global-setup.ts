import { clerkSetup } from "@clerk/testing/playwright";

/**
 * Fetches a Clerk testing token so automated browsers are not blocked by Clerk's bot
 * protection. Needs the development instance's keys; refuses a production instance.
 */
export default async function globalSetup() {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

  if (!publishableKey || !process.env.CLERK_SECRET_KEY) {
    throw new Error("Clerk keys missing; run `vercel env pull .env.local --yes`.");
  }

  await clerkSetup({ publishableKey });
}
