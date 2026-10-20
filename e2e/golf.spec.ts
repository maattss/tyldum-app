/// <reference lib="dom" />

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

  test("a fault's drills gathered in the library, and another fault's", async ({ page }) => {
    await signInAt(page, "/golf/faults/slice");

    await page.getByRole("link", { name: /All \d+ drills for this fault/ }).click();
    await expect(page).toHaveURL(/\/golf\/drills\?fault=slice$/);
    await expect(page.getByText(/drills for slice/)).toBeVisible();
    await expect(page.getByRole("link", { name: /Toe up to toe up/ })).toBeVisible();

    await page.getByRole("combobox", { name: "Fault" }).click();
    await page.getByRole("option", { name: "Shank" }).click();
    await expect(page).toHaveURL(/fault=shank$/);
    await expect(page.getByRole("link", { name: /Toe up to toe up/ })).toHaveCount(0);
    await expect(page.getByText(/drills for shank/)).toBeVisible();
    await expect(page.getByRole("link", { name: /Two balls/ })).toBeVisible();
  });

  test("practice sessions, focus points and the bag", async ({ page }) => {
    await signInAt(page, "/golf");
    await expect(page.getByRole("heading", { name: "Your focus points" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Stick down the spine" })).toBeVisible();

    await page.getByRole("link", { name: "Practice" }).first().click();
    await page.getByRole("button", { name: "Simulator" }).click();
    await expect(page.getByRole("heading", { name: "What to watch" })).toBeVisible();

    await page.getByRole("link", { name: "Profile" }).first().click();
    await expect(page.getByRole("heading", { name: "The bag" })).toBeVisible();
    await expect(page.getByText("30 m gap")).toBeVisible();
  });

  test("a club's carry and name change, and change back", async ({ page }) => {
    await signInAt(page, "/golf/profile");
    const dialog = page.getByRole("dialog");

    await page.getByRole("button", { name: "Edit 7-iron" }).click();
    await dialog.getByLabel("Name").fill("7-iron (test)");
    await dialog.getByLabel("Carry (m)").fill("150");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Edit 7-iron (test)" })).toContainText("150 m");
    await expect(page.getByText("Only 5 m apart").first()).toBeVisible();

    // Back as it was, so the run leaves the bag alone.
    await page.getByRole("button", { name: "Edit 7-iron (test)" }).click();
    await dialog.getByLabel("Name").fill("7-iron");
    await dialog.getByLabel("Carry (m)").fill("145");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("button", { name: "Edit 7-iron" })).toContainText("145 m");
  });

  test("a wedge's half and three-quarter carry join the short distances", async ({ page }) => {
    await signInAt(page, "/golf/profile");
    const dialog = page.getByRole("dialog");
    const wedge = page.getByRole("button", { name: "Edit 56° wedge" });
    const half = dialog.getByLabel("Carry with a half swing (m)");
    const threeQuarter = dialog.getByLabel("Carry with a three-quarter swing (m)");

    await wedge.click();
    const before = [await half.inputValue(), await threeQuarter.inputValue()] as const;

    await half.fill("90");
    await threeQuarter.fill("60");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toContainText("½ shorter than ¾");

    await half.fill("41");
    await threeQuarter.fill("61");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();
    await expect(wedge).toContainText("½ 41 · ¾ 61");
    await expect(page.getByRole("listitem").filter({ hasText: "¾ swing" }).first()).toBeVisible();

    // Back as it was before the run.
    await wedge.click();
    await half.fill(before[0]);
    await threeQuarter.fill(before[1]);
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();
  });

  test("a swing video kept on the device, marked and deleted", async ({ page }) => {
    await signInAt(page, "/golf/video");
    await expect(page.getByText("No swings yet.")).toBeVisible();

    // A short WebM made in the browser stands in for a phone's recording.
    const bytes = await page.evaluate(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 180;
      canvas.height = 320;
      const context = canvas.getContext("2d")!;
      const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: "video/webm" });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => chunks.push(event.data);
      recorder.start();
      for (let frame = 0; frame < 30; frame++) {
        context.fillStyle = `hsl(${frame * 12}, 50%, 40%)`;
        context.fillRect(0, 0, 180, 320);
        await new Promise((resolve) => setTimeout(resolve, 33));
      }
      recorder.stop();
      await new Promise((resolve) => (recorder.onstop = resolve));
      return [...new Uint8Array(await new Blob(chunks).arrayBuffer())];
    });
    await page
      .locator('input[type="file"]:not([capture])')
      .setInputFiles({ name: "swing.webm", mimeType: "video/webm", buffer: Buffer.from(bytes) });

    await expect(page).toHaveURL(/\/golf\/video\/[\w-]+$/);
    await expect(page.getByRole("heading", { name: "Swing" })).toBeVisible();
    await page.getByRole("button", { name: "Mark this frame" }).click();
    await page.getByRole("menuitem", { name: "Impact" }).click();
    await expect(page.getByRole("button", { name: /Impact\s*0\.00 s/ })).toBeEnabled();

    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page).toHaveURL(/\/golf\/video$/);
    await expect(page.getByText("No swings yet.")).toBeVisible();
  });
});
