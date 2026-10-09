import { expect, test } from "@playwright/test";

test.describe("signed out", () => {
  test("pages send you to sign-in and come back afterwards", async ({ page }) => {
    await page.goto("/budget/assets");

    await expect(page).toHaveURL(/\/sign-in\?redirect=%2Fassets/);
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
 * Signs in through the real form as a dedicated test account (E2E_USER_EMAIL and
 * E2E_USER_PASSWORD in .env.e2e, created with npm run user:create), never a real one.
 * Skipped when no test account is configured. Everything it creates, it deletes.
 */
test.describe("signed in", () => {
  const email = process.env.E2E_USER_EMAIL;
  const password = process.env.E2E_USER_PASSWORD;

  test.skip(!email || !password, "set E2E_USER_EMAIL and E2E_USER_PASSWORD in .env.e2e");

  test("an asset valued this month shows on the dashboard", async ({ page }) => {
    const name = `E2E konto ${Date.now()}`;

    // Back to /assets after signing in, which is also part of what is being tested.
    await page.goto("/budget/assets");
    await page.getByLabel("Email").fill(email!);
    await page.getByLabel("Password").fill(password!);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/assets$/);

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
    const row = page.getByRole("link", { name }).locator("xpath=ancestor::div[2]");
    await expect(row).toContainText("12 345 kr");

    await page.goto("/budget/assets");
    await page.getByRole("button", { name: `Delete ${name}` }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByRole("link", { name })).toHaveCount(0);
  });
});
