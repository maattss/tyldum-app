import { expect, test } from "@playwright/test";
import { hasAccount, signInAt } from "./sign-in.js";

/**
 * A gym session as Mats does it: the next session of the rotation, one set logged at the
 * suggested weight, then the workout discarded again so the account is as before. Needs a
 * program loaded for the test account (npm run training:load).
 */
test.describe("training", () => {
  test.skip(!hasAccount, "set E2E_USER_EMAIL and E2E_USER_PASSWORD in .env.e2e");

  test("start the next session, log a set, discard it", async ({ page }) => {
    await signInAt(page, "/training");
    await expect(page.getByRole("heading", { name: "Next session" })).toBeVisible();

    // A workout left open from before is carried on rather than a new one started.
    await page
      .getByRole("link", { name: "Carry on" })
      .or(page.getByRole("button", { name: "Start session" }).first())
      .click();
    await expect(page).toHaveURL(/\/training\/workouts\/\d+$/);

    // The first exercise's first set, prefilled with today's suggested weight.
    const firstCard = page.locator("main section").first();
    await expect(firstCard).toContainText("today");
    await firstCard.getByRole("button", { name: "Log set" }).first().click();
    await expect(firstCard.getByRole("button", { name: "Edit set" })).toHaveCount(1);

    await page.getByRole("button", { name: "Discard workout" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Discard workout" }).click();
    await expect(page).toHaveURL(/\/training$/);
    await expect(page.getByRole("button", { name: "Start session" }).first()).toBeVisible();
  });
});
