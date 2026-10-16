import { beforeAll, describe, expect, test } from "vite-plus/test";
import type { LoanTerms } from "../../../src/modules/budget/domain/loan.js";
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

async function newAsset(user: string, type: string) {
  const response = await call(user, "POST", "/assets", { name: "Lån", type });

  return ((await response.json()) as { asset: { id: number } }).asset.id;
}

const loanOf = async (user: string, id: number) => {
  const body = (await (await call(user, "GET", "/assets")).json()) as {
    assets: { id: number; loan: LoanTerms | null }[];
  };

  return body.assets.find((asset) => asset.id === id)?.loan;
};

const terms = { annualRateBp: 495, repayment: "annuity", termOre: 1_500_000, feeOre: 5_000 };

describe("loan terms", () => {
  test("are set, changed and cleared on a mortgage", async () => {
    const user = newUser();
    const id = await newAsset(user, "mortgage");

    expect(await loanOf(user, id)).toBeNull();
    expect((await call(user, "PUT", `/assets/${id}/loan`, terms)).status).toBe(204);
    expect(await loanOf(user, id)).toEqual(terms);

    await call(user, "PUT", `/assets/${id}/loan`, { ...terms, repayment: "serial" });
    expect(await loanOf(user, id)).toMatchObject({ repayment: "serial" });

    expect((await call(user, "DELETE", `/assets/${id}/loan`)).status).toBe(204);
    expect(await loanOf(user, id)).toBeNull();
  });

  test("the fee may be left out", async () => {
    const user = newUser();
    const id = await newAsset(user, "loan");
    const { feeOre: _fee, ...withoutFee } = terms;

    await call(user, "PUT", `/assets/${id}/loan`, withoutFee);
    expect(await loanOf(user, id)).toMatchObject({ feeOre: 0 });
  });

  test("only on what is borrowed, only one's own, and only sensible terms", async () => {
    const user = newUser();
    const flat = await newAsset(user, "property");
    const card = await newAsset(user, "credit_card");
    const mortgage = await newAsset(user, "mortgage");

    expect((await call(user, "PUT", `/assets/${flat}/loan`, terms)).status).toBe(422);
    expect((await call(user, "PUT", `/assets/${card}/loan`, terms)).status).toBe(422);
    expect((await call(newUser(), "PUT", `/assets/${mortgage}/loan`, terms)).status).toBe(404);
    expect((await call(newUser(), "DELETE", `/assets/${mortgage}/loan`)).status).toBe(404);
    expect(
      (await call(user, "PUT", `/assets/${mortgage}/loan`, { ...terms, termOre: 0 })).status,
    ).toBe(422);
    expect(
      (await call(user, "PUT", `/assets/${mortgage}/loan`, { ...terms, annualRateBp: 4.5 })).status,
    ).toBe(422);
  });

  test("go with the loan when it is deleted", async () => {
    const user = newUser();
    const id = await newAsset(user, "mortgage");

    await call(user, "PUT", `/assets/${id}/loan`, terms);
    expect((await call(user, "DELETE", `/assets/${id}`)).status).toBe(204);
    expect((await call(user, "PUT", `/assets/${id}/loan`, terms)).status).toBe(404);
  });
});
