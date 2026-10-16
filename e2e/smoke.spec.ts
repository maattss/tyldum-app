import { expect, test } from "@playwright/test";
import { hasAccount, signInAt } from "./sign-in.js";

test.describe("signed out", () => {
  test("pages send you to sign-in and come back afterwards", async ({ page }) => {
    await page.goto("/budget/assets");

    await expect(page).toHaveURL(/\/sign-in\?redirect=%2Fbudget%2Fassets/);
    await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  });

  test("the API refuses to answer", async ({ request }) => {
    const response = await request.get("/api/budget/assets");

    expect(response.status()).toBe(401);
  });
});

/**
 * The whole loop as a user does it: add an asset, value it for this month, see it on the
 * dashboard, delete it again.
 *
 * Signs in through the real form as the test account (see sign-in.ts). Everything it
 * creates, it deletes.
 */
test.describe("signed in", () => {
  test.skip(!hasAccount, "set E2E_USER_EMAIL and E2E_USER_PASSWORD in .env.e2e");

  test("an asset valued this month shows on the dashboard", async ({ page }) => {
    const name = `E2E konto ${Date.now()}`;

    // Back to the assets page after signing in, which is also part of what is tested.
    await signInAt(page, "/budget/assets");

    await page.getByLabel("Name").fill(name);
    await page.getByRole("combobox", { name: "Type" }).click();
    await page.getByRole("option", { name: "Cash" }).click();
    await page.getByRole("button", { name: "Add" }).click();
    await expect(page.getByRole("link", { name })).toBeVisible();

    await page.goto("/budget/month");
    const field = page.getByLabel(`Value of ${name} this month`);
    await field.fill("12345");
    // Grouped while typing, without losing the number.
    await expect(field).toHaveValue("12 345");
    await page.getByRole("button", { name: "Save values" }).click();
    await expect(page.getByText("Values saved")).toBeVisible();

    await page.goto("/budget");
    // Amounts are hidden until the eye is tapped.
    await page.getByRole("button", { name: "Show amounts" }).click();
    // The whole row is the link.
    await expect(page.getByRole("link", { name })).toContainText("12 345 kr");

    // Deleted from the asset's own page, which goes back to the list.
    await page.goto("/budget/assets");
    await page.getByRole("link", { name }).click();
    await page.getByRole("button", { name: `Delete ${name}` }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByRole("link", { name })).toHaveCount(0);
  });
});

test.describe("avatar", () => {
  test.skip(!hasAccount, "set E2E_USER_EMAIL and E2E_USER_PASSWORD in .env.e2e");
  test.use({ viewport: { width: 390, height: 844 } });

  test("the home page shows the avatar and leads to the account", async ({ page }, testInfo) => {
    await signInAt(page, "/");

    const link = page.getByRole("link", { name: "Account" });
    const picture = link.locator("svg");
    await expect(picture).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("home.png") });

    await link.click();
    await expect(page).toHaveURL(/\/account$/);
    await page.screenshot({ path: testInfo.outputPath("account.png") });
  });
});
