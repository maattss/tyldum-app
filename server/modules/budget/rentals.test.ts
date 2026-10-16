import { beforeAll, describe, expect, test } from "vite-plus/test";
import type { BudgetItem } from "../../../src/modules/budget/domain/budget-items.js";
import type { RentalEvent, RentalUnit } from "../../../src/modules/budget/domain/rental.js";
import { testApp } from "../../test/app.js";
import { createTestDatabase } from "../../test/database.js";

let app: ReturnType<typeof testApp>;

beforeAll(async () => {
  app = testApp(await createTestDatabase());
});

const newUser = () => `user_${crypto.randomUUID()}`;

function call(user: string, method: string, path: string, body?: unknown) {
  return app.request(`/api/budget${path}`, {
    method,
    headers: { "content-type": "application/json", "x-test-user": user },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const json = async <T>(response: Response | Promise<Response>) =>
  (await (await response).json()) as T;

async function newAsset(user: string, type: string) {
  return (
    await json<{ asset: { id: number } }>(call(user, "POST", "/assets", { name: type, type }))
  ).asset.id;
}

const rentals = (user: string) =>
  json<{ units: RentalUnit[]; events: RentalEvent[] }>(call(user, "GET", "/rentals"));

describe("rental units", () => {
  test("are created with their property and loan, renamed and deleted", async () => {
    const user = newUser();
    const flat = await newAsset(user, "property");
    const mortgage = await newAsset(user, "mortgage");

    expect(await rentals(user)).toEqual({ units: [], events: [] });

    const created = await call(user, "POST", "/rentals", {
      name: "Fabrikkgaten",
      propertyAssetId: flat,
      mortgageAssetId: mortgage,
    });
    const { unit } = await json<{ unit: RentalUnit }>(created);

    expect(created.status).toBe(201);
    expect(unit).toEqual({
      id: unit.id,
      name: "Fabrikkgaten",
      propertyAssetId: flat,
      mortgageAssetId: mortgage,
    });

    await call(user, "PUT", `/rentals/${unit.id}`, { name: "Hybel", propertyAssetId: flat });
    expect((await rentals(user)).units).toEqual([
      { id: unit.id, name: "Hybel", propertyAssetId: flat, mortgageAssetId: null },
    ]);

    expect((await call(user, "DELETE", `/rentals/${unit.id}`)).status).toBe(204);
    expect((await rentals(user)).units).toEqual([]);
  });

  test("refuse assets of the wrong type or someone else's", async () => {
    const user = newUser();
    const car = await newAsset(user, "car");
    const theirs = await newAsset(newUser(), "property");

    expect((await call(user, "POST", "/rentals", { name: "X", propertyAssetId: car })).status).toBe(
      422,
    );
    expect(
      (await call(user, "POST", "/rentals", { name: "X", propertyAssetId: theirs })).status,
    ).toBe(422);
    expect((await call(user, "POST", "/rentals", { name: "X", mortgageAssetId: car })).status).toBe(
      422,
    );
  });

  test("record empty months and one-off costs, and delete them", async () => {
    const user = newUser();
    const { unit } = await json<{ unit: RentalUnit }>(
      call(user, "POST", "/rentals", { name: "Hybel" }),
    );

    const vacancy = await call(user, "POST", `/rentals/${unit.id}/events`, {
      year: 2026,
      month: 7,
      kind: "vacancy",
      amountOre: 500,
    });
    const repair = await call(user, "POST", `/rentals/${unit.id}/events`, {
      year: 2026,
      month: 3,
      kind: "cost",
      amountOre: 400_000,
      note: "  Ny oppvaskmaskin ",
    });

    expect([vacancy.status, repair.status]).toEqual([201, 201]);

    const { events } = await rentals(user);

    // Oldest first; a vacancy has no amount, whatever was sent.
    expect(
      events.map(({ month, kind, amountOre, note }) => [month, kind, amountOre, note]),
    ).toEqual([
      [3, "cost", 400_000, "Ny oppvaskmaskin"],
      [7, "vacancy", 0, ""],
    ]);

    expect((await call(user, "DELETE", `/rentals/${unit.id}/events/${events[0]!.id}`)).status).toBe(
      204,
    );
    expect((await rentals(user)).events).toHaveLength(1);
  });

  test("a cost needs an amount and a note; another user's unit is out of reach", async () => {
    const user = newUser();
    const { unit } = await json<{ unit: RentalUnit }>(
      call(user, "POST", "/rentals", { name: "Hybel" }),
    );
    const cost = { year: 2026, month: 3, kind: "cost", amountOre: 100, note: "Maling" };

    expect(
      (await call(user, "POST", `/rentals/${unit.id}/events`, { ...cost, note: "" })).status,
    ).toBe(422);
    expect(
      (await call(user, "POST", `/rentals/${unit.id}/events`, { ...cost, amountOre: 0 })).status,
    ).toBe(422);
    expect((await call(newUser(), "POST", `/rentals/${unit.id}/events`, cost)).status).toBe(404);
    expect((await call(newUser(), "DELETE", `/rentals/${unit.id}`)).status).toBe(404);
  });

  test("items belong to one's own units, and stay when the unit goes", async () => {
    const user = newUser();
    const { unit } = await json<{ unit: RentalUnit }>(
      call(user, "POST", "/rentals", { name: "Hybel" }),
    );
    const rent = {
      name: "Husleie",
      kind: "income",
      amountOre: 1_500_000,
      cadence: "monthly",
      start: { year: 2026, month: 1 },
    };

    const { item } = await json<{ item: BudgetItem }>(
      call(user, "POST", "/items", { ...rent, rentalUnitId: unit.id }),
    );

    expect(item.rentalUnitId).toBe(unit.id);
    expect(
      (await call(newUser(), "POST", "/items", { ...rent, rentalUnitId: unit.id })).status,
    ).toBe(422);

    await call(user, "DELETE", `/rentals/${unit.id}`);

    const { items } = await json<{ items: BudgetItem[] }>(call(user, "GET", "/items"));

    expect(items).toEqual([{ ...item, rentalUnitId: null }]);
  });
});
