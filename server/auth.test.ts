import { beforeEach, describe, expect, test } from "vite-plus/test";
import { testApp } from "./test/app.js";
import { authenticateWith, authOrigins, createAuth } from "./auth.js";
import type { Database } from "./db/database.js";
import { createTestDatabase } from "./test/database.js";

describe("authOrigins", () => {
  test("production has exactly one origin, so passkeys belong to one domain", () => {
    expect(
      authOrigins({ VERCEL_ENV: "production", BETTER_AUTH_URL: "https://tyldum.app" }),
    ).toEqual({
      baseURL: "https://tyldum.app",
      trustedOrigins: ["https://tyldum.app"],
    });
  });

  test("production refuses to guess its address", () => {
    expect(() => authOrigins({ VERCEL_ENV: "production" })).toThrow();
  });

  test("a preview trusts both its branch URL and its deployment URL", () => {
    expect(
      authOrigins({
        VERCEL_ENV: "preview",
        VERCEL_BRANCH_URL: "tyldum-app-git-x.vercel.app",
        VERCEL_URL: "tyldum-app-abc.vercel.app",
      }).trustedOrigins,
    ).toEqual(["https://tyldum-app-git-x.vercel.app", "https://tyldum-app-abc.vercel.app"]);
  });

  test("local development defaults to vercel dev's address", () => {
    expect(authOrigins({}).baseURL).toBe("http://localhost:5299");
  });
});

/**
 * Real Better Auth against PGlite, through the real Hono app: sign-in, cookies and the
 * session check are exercised end to end, with nothing faked.
 */
describe("signing in", () => {
  const origin = "http://localhost:5299";
  const secret = "test-secret-that-is-at-least-32-characters-long";
  const email = "owner@tyldum.test";
  const password = "a-long-test-password";

  let db: Database;
  let app: ReturnType<typeof testApp>;

  // A fresh database per test, so the sign-in attempt limit never carries between tests.
  beforeEach(async () => {
    db = await createTestDatabase();

    const options = { database: db, secret, baseURL: origin, trustedOrigins: [origin] };
    const auth = createAuth(options);

    // The one account, created the way scripts/create-user.ts does it.
    await createAuth({ ...options, allowSignUp: true }).api.signUpEmail({
      body: { name: "Owner", email, password },
    });

    app = testApp(db, {
      authenticate: authenticateWith(auth),
      authHandler: (request) => auth.handler(request),
    });
  });

  const post = (path: string, body: unknown, from = origin) =>
    app.request(path, {
      method: "POST",
      headers: { "content-type": "application/json", origin: from },
      body: JSON.stringify(body),
    });

  test("the right password gives a session cookie that opens the API", async () => {
    const signIn = await post("/api/auth/sign-in/email", { email, password });
    expect(signIn.status).toBe(200);

    const cookie = signIn.headers.get("set-cookie");
    expect(cookie).toContain("HttpOnly");

    const assets = await app.request("/api/budget/assets", { headers: { cookie: cookie ?? "" } });
    expect(assets.status).toBe(200);
  });

  test("a wrong password gives no session", async () => {
    const signIn = await post("/api/auth/sign-in/email", { email, password: "not-the-password" });

    expect(signIn.status).toBe(401);
    expect(signIn.headers.get("set-cookie") ?? "").not.toContain("session_token=");
  });

  test("nobody can sign up through the API", async () => {
    const intruder = { email: "intruder@tyldum.test", password: "another-long-password" };

    expect((await post("/api/auth/sign-up/email", { name: "Intruder", ...intruder })).ok).toBe(
      false,
    );
    expect((await post("/api/auth/sign-in/email", intruder)).status).toBe(401);
  });

  test("a sign-in from another site is refused", async () => {
    // Better Auth's CSRF protection: only trusted origins may sign in.
    const signIn = await post(
      "/api/auth/sign-in/email",
      { email, password },
      "https://evil.example",
    );

    expect(signIn.status).toBe(403);
  });

  test("repeated wrong passwords are throttled", async () => {
    // Counted in the database, so the limit holds across Vercel function instances.
    const attempts = [];

    for (let attempt = 0; attempt < 5; attempt++) {
      attempts.push((await post("/api/auth/sign-in/email", { email, password: "guess" })).status);
    }

    expect(attempts).toContain(429);
  });

  test("data routes refuse a request without a session", async () => {
    expect((await app.request("/api/budget/assets")).status).toBe(401);
  });
});
