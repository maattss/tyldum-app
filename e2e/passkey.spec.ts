import { expect, test } from "@playwright/test";
import { hasAccount, signInAt } from "./sign-in.js";

type CredentialsGet = { at: number; mediation: string };

/**
 * Signing in with a passkey, on Chromium's virtual authenticator. The passkey dialog has
 * to open straight from the tap (Safari refuses it once too long has passed), so the
 * challenge is fetched before the tap; this checks the dialog does not wait on the server.
 * It runs on the e2e account and removes every passkey there, before and after.
 */
test.describe("passkey", () => {
  test.skip(!hasAccount, "set E2E_USER_EMAIL and E2E_USER_PASSWORD in .env.e2e");

  test("add one, sign out, sign in with it straight from the tap", async ({ page, context }) => {
    const cdp = await context.newCDPSession(page);
    await cdp.send("WebAuthn.enable");
    await cdp.send("WebAuthn.addVirtualAuthenticator", {
      options: {
        protocol: "ctap2",
        transport: "internal",
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    });
    // Record when the page asks the browser for a passkey, and how.
    // Plain script text: this folder is type-checked without the DOM's types.
    await page.addInitScript({
      content: `
        window.passkeyCalls = [];
        const get = navigator.credentials.get.bind(navigator.credentials);
        navigator.credentials.get = (options) => {
          window.passkeyCalls.push({ at: performance.now(), mediation: options?.mediation ?? "modal" });
          return get(options);
        };
      `,
    });
    const calls = () => page.evaluate<CredentialsGet[]>("window.passkeyCalls");
    const now = () => page.evaluate<number>("performance.now()");

    await signInAt(page, "/account");
    // Left over from a run that failed: a virtual authenticator's passkeys never work again.
    await deletePasskeys();
    await page.reload();
    await page.getByRole("button", { name: "Add a passkey" }).click();
    await expect.poll(async () => (await listPasskeys()).length, { timeout: 15_000 }).toBe(1);

    await page
      .getByRole("button", { name: /Sign out$/ })
      .last()
      .click();
    await expect(page).toHaveURL(/sign-in/);
    // The challenge is ready once autofill is offered with it.
    await expect
      .poll(async () => (await calls()).some((call) => call.mediation === "conditional"))
      .toBe(true);

    const tappedAt = await now();
    await page.getByRole("button", { name: "Sign in with a passkey" }).click();
    await expect(page).not.toHaveURL(/sign-in/);

    const dialog = (await calls()).find((call) => call.mediation !== "conditional");
    expect(dialog!.at - tappedAt).toBeLessThan(200);

    await deletePasskeys();

    async function deletePasskeys() {
      for (const passkey of await listPasskeys()) {
        await page.request.post("/api/auth/passkey/delete-passkey", { data: { id: passkey.id } });
      }
    }

    async function listPasskeys(): Promise<{ id: string }[]> {
      return (await page.request.get("/api/auth/passkey/list-user-passkeys")).json();
    }
  });
});
