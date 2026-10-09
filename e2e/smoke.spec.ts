import { clerk } from "@clerk/testing/playwright";
import { expect, test } from "@playwright/test";

test.describe("signed out", () => {
  test("pages send you to sign-in and come back afterwards", async ({ page }) => {
    await page.goto("/assets");

    await expect(page).toHaveURL(/\/sign-in\?redirect_url=%2Fassets/);
    await expect(page.getByRole("heading", { name: /continue to/i })).toBeVisible();
  });

  test("the API refuses to answer", async ({ request }) => {
    const response = await request.get("/api/assets");

    expect(response.status()).toBe(401);
  });
});

/**
 * The whole loop as a user does it: add an asset, value it for this month, see it on the
 * dashboard, delete it again.
 *
 * Signs in as a dedicated test user (E2E_USER_EMAIL in .env.e2e), never a real account: Clerk's
 * backend issues a one-time sign-in token, so no password is typed anywhere. Skipped when
 * no test user is configured. Everything it creates, it deletes.
 */
test.describe("signed in", () => {
  const email = process.env.E2E_USER_EMAIL;

  test.skip(!email, "set E2E_USER_EMAIL to a Clerk test user to run this");

  test("an asset valued this month shows on the dashboard", async ({ page }) => {
    const name = `E2E konto ${Date.now()}`;

    await page.goto("/sign-in");
    await clerk.signIn({ page, emailAddress: email! });

    await page.goto("/assets");
    await page.getByLabel("Name").fill(name);
    await page.getByRole("combobox", { name: "Type" }).click();
    await page.getByRole("option", { name: "Cash" }).click();
    await page.getByRole("button", { name: "Add" }).click();
    await expect(page.getByRole("link", { name })).toBeVisible();

    await page.goto("/month");
    const field = page.getByLabel(`Value of ${name} this month`);
    await field.fill("12345");
    // Grouped while typing, without losing the number.
    await expect(field).toHaveValue("12 345");
    await page.getByRole("button", { name: "Save values" }).click();
    await expect(page.getByText("Values saved")).toBeVisible();

    await page.goto("/dashboard");
    const row = page.getByRole("link", { name }).locator("xpath=ancestor::div[2]");
    await expect(row).toContainText("12 345 kr");

    await page.goto("/assets");
    await page.getByRole("button", { name: `Delete ${name}` }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByRole("link", { name })).toHaveCount(0);
  });
});
