import { createApp } from "../app.js";
import type { Database } from "../db/database.js";
import { ensureTestUser } from "./database.js";

type Dependencies = Parameters<typeof createApp>[0];

/**
 * The real app over a test database, with every outside dependency faked: the signed-in
 * user is whatever the x-test-user header says, and nothing reaches Vegvesen, SSB, Yahoo,
 * Norges Bank, a model or AI Gateway. A test overrides only what it is about.
 */
export function testApp(db: Database, overrides: Partial<Dependencies> = {}) {
  return createApp({
    database: () => db,
    authenticate: async (request) => {
      const userId = request.headers.get("x-test-user");

      // Every user_id references auth_users, so whoever the header names exists from
      // their first request, as a signed-in user would.
      if (userId !== null) {
        await ensureTestUser(db, userId);
      }

      return userId;
    },
    // Real sign-in is covered in auth.test.ts; the others are about the data routes.
    authHandler: async () => new Response(null, { status: 404 }),
    lookupVehicle: null,
    fetchHousePriceIndex: async () => [],
    prices: {
      search: async () => [],
      quote: async () => null,
      closes: async () => [],
    },
    rates: async () => [],
    cronSecret: null,
    trainingModel: "unused/in-these-tests",
    golfModel: "unused/in-these-tests",
    aiCredits: async () => ({ balance: 14.5, used: 0.5 }),
    // Dropped: work after the response would take the fake model's replies meant for the
    // next request. A test about it passes its own.
    defer: () => {},
    ...overrides,
  });
}
