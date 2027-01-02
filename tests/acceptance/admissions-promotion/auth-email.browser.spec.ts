import { expect, test } from "@playwright/test";

test("a user requests recovery from sign-in and uses the synthetic provider code", async ({ page }) => {
  await page.goto("/en/login");
  await page.getByRole("link", { name: "Reset or set password" }).click();
  await page.getByRole("region", { name: "Request recovery code" }).getByLabel("Email").fill("recovery@example.test");
  await page.getByRole("button", { name: "Send recovery code" }).click();
  await expect(page.getByRole("status")).toContainText("If the account");
  const setup = page.getByRole("region", { name: "Set password" });
  await setup.getByLabel("Email").fill("recovery@example.test");
  await setup.getByLabel("Code").fill("987654");
  await setup.getByLabel("New password", { exact: true }).fill("synthetic-reset-password");
  await setup.getByLabel("Confirm password").fill("synthetic-reset-password");
  await setup.getByRole("button", { name: "Set password" }).click();
  await expect(page).toHaveURL(/\/en\/login\?reset=1$/);
  await page.getByLabel("Email").fill("recovery@example.test");
  await page.getByLabel("Password").fill("synthetic-reset-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/en\/settings$/);
});
