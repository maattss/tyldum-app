import { beforeAll, describe, expect, test } from "vite-plus/test";
import type { Todo } from "../../../src/modules/todo/contract.js";
import { testApp } from "../../test/app.js";
import { createTestDatabase } from "../../test/database.js";

let app: ReturnType<typeof testApp>;

beforeAll(async () => {
  app = testApp(await createTestDatabase());
});

const newUser = () => `user_${crypto.randomUUID()}`;

function call(user: string | null, method: string, path = "", body?: unknown) {
  const headers: Record<string, string> = { "content-type": "application/json" };

  if (user !== null) {
    headers["x-test-user"] = user;
  }

  return app.request(`/api/todo${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const add = async (user: string, text: string) =>
  ((await (await call(user, "POST", "", { text })).json()) as { todo: Todo }).todo;

const list = async (user: string) =>
  ((await (await call(user, "GET")).json()) as { todos: Todo[] }).todos;

describe("to-do list", () => {
  test("needs a signed-in user", async () => {
    expect((await call(null, "GET")).status).toBe(401);
    expect((await call(null, "POST", "", { text: "x" })).status).toBe(401);
  });

  test("adds, ticks off, opens again, rewords and deletes", async () => {
    const user = newUser();

    expect(await list(user)).toEqual([]);

    const tyres = await add(user, "  Bytte dekk  ");
    const bank = await add(user, "Ringe banken");

    expect(tyres).toMatchObject({ text: "Bytte dekk", doneAt: null });
    // Open ones newest first.
    expect((await list(user)).map((todo) => todo.text)).toEqual(["Ringe banken", "Bytte dekk"]);

    const done = await call(user, "PATCH", `/${bank.id}`, { done: true });
    expect(((await done.json()) as { todo: Todo }).todo.doneAt).not.toBeNull();
    // Done ones after the open ones.
    expect((await list(user)).map((todo) => [todo.text, todo.doneAt !== null])).toEqual([
      ["Bytte dekk", false],
      ["Ringe banken", true],
    ]);

    await call(user, "PATCH", `/${bank.id}`, { done: false, text: "Ringe banken om lånet" });
    expect((await list(user))[0]).toMatchObject({ text: "Ringe banken om lånet", doneAt: null });

    expect((await call(user, "DELETE", `/${tyres.id}`)).status).toBe(204);
    expect((await list(user)).map((todo) => todo.id)).toEqual([bank.id]);
  });

  test("ticking off twice keeps when it was first done", async () => {
    const user = newUser();
    const todo = await add(user, "Vaske bilen");

    await call(user, "PATCH", `/${todo.id}`, { done: true });
    const first = (await list(user))[0]!.doneAt;
    await call(user, "PATCH", `/${todo.id}`, { done: true });

    expect((await list(user))[0]!.doneAt).toBe(first);
  });

  test("another user's to-dos are out of reach", async () => {
    const owner = newUser();
    const other = newUser();
    const todo = await add(owner, "Hemmelig");

    expect(await list(other)).toEqual([]);
    expect((await call(other, "PATCH", `/${todo.id}`, { done: true })).status).toBe(404);
    expect((await call(other, "DELETE", `/${todo.id}`)).status).toBe(404);
    expect((await list(owner))[0]!.doneAt).toBeNull();
  });

  test("refuses nonsense", async () => {
    const user = newUser();
    const todo = await add(user, "Noe");

    expect((await call(user, "POST", "", { text: "   " })).status).toBe(422);
    expect((await call(user, "POST", "", { text: "x".repeat(501) })).status).toBe(422);
    expect((await call(user, "PATCH", `/${todo.id}`, {})).status).toBe(422);
    expect((await call(user, "PATCH", "/abc", { done: true })).status).toBe(404);
    expect((await call(user, "DELETE", "/999999")).status).toBe(404);
  });
});
