import { expect, type Page } from "@playwright/test";

/**
 * The test account from .env.e2e (created with npm run user:create), never a real one.
 * Tests that sign in are skipped when it is not configured.
 */
export const account = {
  email: process.env.E2E_USER_EMAIL,
  password: process.env.E2E_USER_PASSWORD,
};

export const hasAccount = Boolean(account.email && account.password);

/** Go to a page and sign in through the real form, landing back on that page. */
export async function signInAt(page: Page, path: string) {
  await page.goto(path);
  // On a phone the form is one tap away behind the passkey; from md up it shows at once.
  const usePassword = page.getByRole("button", { name: "Use email and password" });
  const email = page.getByLabel("Email");
  await expect(email.or(usePassword).first()).toBeVisible();

  if (await usePassword.isVisible()) {
    await usePassword.click();
  }

  await page.getByLabel("Email").fill(account.email!);
  await page.getByLabel("Password").fill(account.password!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${path.replace(/\//g, "\\/")}$`));
}
