import { beforeAll, describe, expect, test } from "vite-plus/test";
import { testApp } from "../../test/app.js";
import { createTestDatabase } from "../../test/database.js";

let app: ReturnType<typeof testApp>;

beforeAll(async () => {
  app = testApp(await createTestDatabase());
});

const newUser = () => `user_${crypto.randomUUID()}`;

function call(user: string | null, method: string, body?: unknown) {
  const headers: Record<string, string> = { "content-type": "application/json" };

  if (user !== null) {
    headers["x-test-user"] = user;
  }

  return app.request("/api/baby", {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const read = async (response: Response | Promise<Response>) => (await response).json();

describe("due date", () => {
  test("needs a signed-in user", async () => {
    expect((await call(null, "GET")).status).toBe(401);
    expect((await call(null, "PUT", { dueDate: "2031-04-14" })).status).toBe(401);
    expect((await call(null, "DELETE")).status).toBe(401);
  });

  test("is none until set, then can be moved", async () => {
    const user = newUser();

    expect(await read(call(user, "GET"))).toEqual({ dueDate: null });
    expect(await read(call(user, "PUT", { dueDate: "2031-04-14" }))).toEqual({
      dueDate: "2031-04-14",
    });
    await call(user, "PUT", { dueDate: "2031-04-10" });
    expect(await read(call(user, "GET"))).toEqual({ dueDate: "2031-04-10" });
  });

  test("can be removed, and set again", async () => {
    const user = newUser();

    await call(user, "PUT", { dueDate: "2031-04-14" });
    expect(await read(call(user, "DELETE"))).toEqual({ dueDate: null });
    expect(await read(call(user, "GET"))).toEqual({ dueDate: null });
    // Removing what is not there is no error.
    expect((await call(user, "DELETE")).status).toBe(200);
    await call(user, "PUT", { dueDate: "2031-06-08" });
    expect(await read(call(user, "GET"))).toEqual({ dueDate: "2031-06-08" });
  });

  test("is each user's own", async () => {
    const a = newUser();
    const b = newUser();

    await call(a, "PUT", { dueDate: "2031-04-14" });
    expect(await read(call(b, "GET"))).toEqual({ dueDate: null });
  });

  test("refuses what is not a date", async () => {
    expect((await call(newUser(), "PUT", { dueDate: "14. april" })).status).toBe(422);
  });
});
