import { expect, test } from "@playwright/test";
import { hasAccount, signInAt } from "./sign-in.js";

/** From a symptom to a cause to a drill, the fault finder's path. Changes nothing. */
test.describe("golf", () => {
  test.skip(!hasAccount, "set E2E_USER_EMAIL and E2E_USER_PASSWORD in .env.e2e");

  test("slice → its most common cause → a drill", async ({ page }) => {
    await signInAt(page, "/golf");

    await page.getByRole("link", { name: /Slice/ }).click();
    await expect(page.getByRole("heading", { name: "Slice" })).toBeVisible();
    await expect(page.getByText("Face open at impact")).toBeVisible();

    await page.getByRole("link", { name: /Toe up to toe up/ }).click();
    await expect(page.getByRole("heading", { name: "How to do it" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Slice: face open at impact/ })).toBeVisible();
  });
});
