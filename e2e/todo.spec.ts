import { expect, type Page, test } from "@playwright/test";
import { hasAccount, signInAt } from "./sign-in.js";

/** Waits for the change the page sends behind its optimistic update to be saved. */
const saved = (page: Page, method: string) =>
  page.waitForResponse(
    (response) => response.url().includes("/api/todo") && response.request().method() === method,
  );

/** To-dos an earlier run left behind when it failed halfway. */
async function removeLeftovers(page: Page) {
  const done = page.getByRole("button", { name: /^Done \(\d+\)$/ });

  if ((await done.count()) > 0) {
    await done.click();
  }

  for (;;) {
    const open = page.getByRole("button", { name: /^Change E2E husk/ });
    const finished = page.getByRole("button", { name: /^Delete E2E husk/ });

    if ((await finished.count()) > 0) {
      const deleted = saved(page, "DELETE");
      await finished.first().click();
      await deleted;
    } else if ((await open.count()) > 0) {
      const deleted = saved(page, "DELETE");
      await open.first().click();
      await page.getByRole("button", { name: /^Delete E2E husk/ }).click();
      await deleted;
    } else {
      break;
    }
  }

  await page.reload();
}

/** Add a to-do, change it, tick it off, open it again, and delete it. Leaves nothing. */
test.describe("to-do", () => {
  test.skip(!hasAccount, "set E2E_USER_EMAIL and E2E_USER_PASSWORD in .env.e2e");

  test("add, change, tick off and delete", async ({ page }) => {
    const text = `E2E husk ${Date.now()}`;

    await signInAt(page, "/todo");
    await removeLeftovers(page);
    const added = saved(page, "POST");
    await page.getByLabel("Something to remember").fill(text);
    await page.getByLabel("Something to remember").press("Enter");
    expect((await added).status()).toBe(201);
    await expect(page.getByRole("button", { name: `Tick off ${text}` })).toBeEnabled();

    const changed = saved(page, "PATCH");
    await page.getByRole("button", { name: `Change ${text}` }).click();
    await page.getByLabel("Change the to-do").fill(`${text} (endret)`);
    await page.getByLabel("Change the to-do").press("Enter");
    expect((await changed).status()).toBe(200);

    const ticked = saved(page, "PATCH");
    await page.getByRole("button", { name: `Tick off ${text} (endret)` }).click();
    await expect(page.getByText("Ticked off.")).toBeVisible();
    expect((await ticked).status()).toBe(200);

    // Saved, so still done after a reload.
    await page.reload();
    await page.getByRole("button", { name: /^Done \(\d+\)$/ }).click();
    const deleted = saved(page, "DELETE");
    await page.getByRole("button", { name: `Delete ${text} (endret)` }).click();
    expect((await deleted).status()).toBe(204);
    await expect(page.getByText(text)).toHaveCount(0);
  });
});
