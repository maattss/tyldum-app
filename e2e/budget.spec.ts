import { expect, type Page, test } from "@playwright/test";
import { hasAccount, signInAt } from "./sign-in.js";

const NBSP = String.fromCharCode(0x00a0);

/** Delete an asset from its own page, where edit and delete live; it lands back on the list. */
async function deleteAsset(page: Page, name: string | RegExp) {
  await page.getByRole("link", { name }).first().click();
  // The test assets' names end in "(test <time>)"; a trade's delete button does not.
  await page.getByRole("button", { name: /^Delete .*\(test \d+\)$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/budget\/assets$/);
}

/** Delete what an earlier, failed run left behind, so text is found once. */
async function removeLeftovers(page: Page) {
  // The add form appears with the list, so the count below is of a loaded list.
  await expect(page.getByRole("button", { name: "Add", exact: true })).toBeVisible();
  const leftover = page.getByRole("link", { name: /\(test \d+\)/ });

  for (let left = await leftover.count(); left > 0; left--) {
    await deleteAsset(page, /\(test \d+\)/);
    await expect(leftover).toHaveCount(left - 1);
  }
}

/** A half-owned asset: the whole value is typed, net worth counts the half. Cleans up after. */
test.describe("budget", () => {
  test.skip(!hasAccount, "set E2E_USER_EMAIL and E2E_USER_PASSWORD in .env.e2e");

  test("an asset owned in part counts only its share", async ({ page }) => {
    const name = `Hytte (test ${Date.now()})`;

    await signInAt(page, "/budget/assets");
    await removeLeftovers(page);
    await page.getByLabel("Name").fill(name);
    await page.getByLabel("Type").click();
    await page.getByRole("option", { name: "Property" }).click();
    await page.getByLabel("Your share").fill("50");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("link", { name })).toBeVisible();

    await page.goto("/budget/month");
    await page.getByLabel(`Value of ${name} this month`).fill("1 000 000");
    await page.getByRole("button", { name: "Save values" }).click();
    await expect(page.getByText("Values saved")).toBeVisible();

    await page.goto("/budget/assets");
    await page.getByRole("button", { name: "Show amounts" }).click();
    await expect(page.getByText(`50 % of 1${NBSP}000${NBSP}000${NBSP}kr`)).toBeVisible();
    // In the asset's own row: on an account with nothing else, the totals say the same.
    await expect(
      page.getByRole("link", { name }).getByText(`500${NBSP}000${NBSP}kr`, { exact: true }),
    ).toBeVisible();

    await page.getByRole("link", { name }).click();
    await expect(page.getByText("Property · 50 %")).toBeVisible();
    await expect(page.getByText(/Your share, 50 %, is 500.000.kr/)).toBeVisible();

    await page.goto("/budget/assets");
    await deleteAsset(page, name);
    await expect(page.getByRole("link", { name })).toBeHidden();
  });
});

/** A stock account priced from the market: search, buy, see the holding. Real providers. */
test.describe("budget market prices", () => {
  test.skip(!hasAccount, "set E2E_USER_EMAIL and E2E_USER_PASSWORD in .env.e2e");

  test("a purchase shows as a holding with a price", async ({ page }) => {
    const name = `Aksjer (test ${Date.now()})`;

    await signInAt(page, "/budget/assets");
    await removeLeftovers(page);
    await page.getByLabel("Name").fill(name);
    await page.getByLabel("Type").click();
    await page.getByRole("option", { name: "Stocks & funds" }).click();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.getByRole("link", { name }).click();

    const dialog = page.getByRole("dialog");

    await page.getByRole("button", { name: "Add trade" }).click();
    await dialog.getByLabel("Share or fund").fill("Sparebanken Norge");
    await dialog.getByRole("button", { name: /SBNOR\.OL/ }).click();
    await dialog.getByLabel("Date").fill("2026-10-01");
    await dialog.getByLabel("Units").fill("10");
    await dialog.getByLabel("Paid, including fees").fill("1 900");
    await dialog.getByRole("button", { name: "Add", exact: true }).click();
    await expect(dialog).toBeHidden();

    await expect(page.getByText(/10 shares · price from/)).toBeVisible();
    await page.getByRole("button", { name: "1 trade" }).click();
    await expect(page.getByText(/Buy 10$/)).toBeVisible();

    await page.goto("/budget/assets");
    await deleteAsset(page, name);
    await expect(page.getByRole("link", { name })).toBeHidden();
  });
});
