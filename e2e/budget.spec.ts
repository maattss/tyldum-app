import { expect, test } from "@playwright/test";
import { hasAccount, signInAt } from "./sign-in.js";

const NBSP = String.fromCharCode(0x00a0);

/** A half-owned asset: the whole value is typed, net worth counts the half. Cleans up after. */
test.describe("budget", () => {
  test.skip(!hasAccount, "set E2E_USER_EMAIL and E2E_USER_PASSWORD in .env.e2e");

  test("an asset owned in part counts only its share", async ({ page }) => {
    const name = `Hytte (test ${Date.now()})`;

    await signInAt(page, "/budget/assets");
    await page.getByLabel("Name").fill(name);
    await page.getByLabel("Type").click();
    await page.getByRole("option", { name: "Property" }).click();
    await page.getByLabel("Your share").fill("50");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("link", { name })).toBeVisible();
    await expect(page.getByText(`Property · 50 %`)).toBeVisible();

    await page.goto("/budget/month");
    await page.getByLabel(`Value of ${name} this month`).fill("1 000 000");
    await page.getByRole("button", { name: "Save values" }).click();
    await expect(page.getByText("Values saved")).toBeVisible();

    await page.goto("/budget/assets");
    await page.getByRole("button", { name: "Show amounts" }).click();
    await expect(page.getByText(`50 % of 1${NBSP}000${NBSP}000${NBSP}kr`)).toBeVisible();
    await expect(page.getByText(`500${NBSP}000${NBSP}kr`, { exact: true })).toBeVisible();

    await page.getByRole("link", { name }).click();
    await expect(page.getByText(/Your share, 50 %, is 500.000.kr/)).toBeVisible();

    await page.goto("/budget/assets");
    await page.getByRole("button", { name: `Delete ${name}` }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByRole("link", { name })).toBeHidden();
  });
});
