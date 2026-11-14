import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { hasAccount, signInAt } from "./sign-in.js";

/**
 * The workout logger beyond one set: finishing, deleting a set and taking it back, a set
 * logged without a connection, and a set typed while the one before it is still saving.
 * Each test discards its workout, so the account is as before. Signed in once for all of
 * them, as sign-in is rate-limited. Needs a program loaded for the test account (npm run
 * training:load).
 */
test.describe("workout", () => {
  test.skip(!hasAccount, "set E2E_USER_EMAIL and E2E_USER_PASSWORD in .env.e2e");
  test.describe.configure({ mode: "serial" });

  let context: BrowserContext;
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext();
    page = await context.newPage();
    await signInAt(page, "/training");
  });

  test.afterAll(async () => {
    await context.close();
  });

  /** Open the workout in progress, or start the next session. */
  async function startWorkout(page: Page) {
    await page.goto("/training");
    await page
      .getByRole("link", { name: "Carry on" })
      .or(page.getByRole("button", { name: "Start session" }).first())
      .click();
    await expect(page).toHaveURL(/\/training\/workouts\/\d+$/);

    return page.url();
  }

  async function discard(page: Page) {
    await page.getByRole("button", { name: "Discard workout" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Discard workout" }).click();
    await expect(page).toHaveURL(/\/training$/);
  }

  const firstCard = (page: Page) => page.locator("main section").first();

  test("finish with a rating and notes, land on training, then open and discard it", async () => {
    const url = await startWorkout(page);

    await firstCard(page).getByRole("button", { name: "Log set" }).first().click();
    await expect(firstCard(page).getByRole("button", { name: "Edit set" })).toHaveCount(1);

    await page.getByRole("button", { name: "Finish workout" }).click();
    await expect(page.getByRole("heading", { name: "Session done" })).toBeVisible();
    await expect(page.getByText("1 set logged")).toBeVisible();
    await page.getByRole("group", { name: "How did the session go?" }).getByText("5").click();
    await page.getByLabel("Notes").fill("e2e: felt fine");
    await page.getByRole("button", { name: "Done", exact: true }).click();

    // Back to the front page and the next session, not the workout just finished.
    await expect(page).toHaveURL(/\/training$/);
    await expect(page.getByText("Workout done. Well trained!")).toBeVisible();

    await page.goto(url);
    await expect(page.getByText("e2e: felt fine")).toBeVisible();
    await page.getByRole("button", { name: "Open it again" }).click();
    await discard(page);
  });

  test("delete a set, and undo brings it back", async () => {
    await startWorkout(page);
    const card = firstCard(page);

    await card.getByRole("button", { name: "Log set" }).first().click();
    // Saved: it has its real id, so it can be deleted.
    await expect(card.getByRole("button", { name: "Delete set" })).toBeEnabled();
    await card.getByRole("button", { name: "Delete set" }).click();
    await expect(card.getByRole("button", { name: "Edit set" })).toHaveCount(0);

    const saved = page.waitForResponse(
      (response) => response.request().method() === "POST" && /\/sets$/.test(response.url()),
    );
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(card.getByRole("button", { name: "Edit set" })).toHaveCount(1);
    await saved;
    // The answers kept on the phone are written a second behind.
    await page.waitForTimeout(1500);
    await page.reload();
    await expect(firstCard(page).getByRole("button", { name: "Edit set" })).toHaveCount(1);

    await discard(page);
  });

  test("a set logged offline is kept through a reload and saved once online", async () => {
    const url = await startWorkout(page);
    // The app opens offline from the service worker, as on the phone.
    // A string: the e2e files are checked without the DOM's types.
    await page.evaluate("navigator.serviceWorker.ready.then(() => true)");
    await page.reload();
    await expect(firstCard(page).getByRole("button", { name: "Log set" }).first()).toBeVisible();
    // The workout kept on the phone (written a second behind), to open it offline.
    await page.waitForTimeout(1500);

    await context.setOffline(true);
    await firstCard(page).getByRole("button", { name: "Log set" }).first().click();
    await expect(firstCard(page).getByRole("button", { name: "Edit set" })).toHaveCount(1);

    await page.reload();
    await expect(page).toHaveURL(url);
    // Still shown as logged, not yet saved (no id to edit it by).
    await expect(firstCard(page).getByRole("button", { name: "Edit set" })).toBeDisabled();

    await context.setOffline(false);
    await expect(firstCard(page).getByRole("button", { name: "Edit set" })).toBeEnabled({
      timeout: 20_000,
    });
    // Saved on the server: there after a reload, once the kept answers are written.
    await page.waitForTimeout(1500);
    await page.reload();
    await expect(firstCard(page).getByRole("button", { name: "Edit set" })).toHaveCount(1);

    await discard(page);
  });

  test("what is typed for the next set stays when the set before it saves", async () => {
    await startWorkout(page);
    const card = firstCard(page);
    let release = () => {};
    const answered = new Promise<void>((resolve) => (release = resolve));

    // The first set's answer held back, as on one bar in the gym.
    await page.route(/\/api\/training\/workouts\/\d+\/sets$/, async (route) => {
      const response = await route.fetch();
      await answered;
      await route.fulfill({ response });
    });

    await card.getByRole("button", { name: "Log set" }).first().click();
    await expect(card.getByText("Set 2 of", { exact: false })).toBeVisible();
    await card.getByLabel("Reps", { exact: true }).fill("3");

    release();
    // Saved and fetched again: the set has its real id.
    await expect(card.getByRole("button", { name: "Delete set" })).toBeEnabled();
    await expect(card.getByLabel("Reps", { exact: true })).toHaveValue("3");

    await page.unroute(/\/api\/training\/workouts\/\d+\/sets$/);
    await discard(page);
  });
});
