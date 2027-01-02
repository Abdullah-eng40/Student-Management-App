import { expect, test } from "@playwright/test";
import { origin } from "./fixtures";
import { sessionState } from "./session-state";

test("a user requests recovery from sign-in and uses the synthetic provider code", async ({ page }) => {
  await page.goto("/en/login");
  await page.getByRole("link", { name: "Reset or set password" }).click();
  await page.getByRole("region", { name: "Request recovery code" }).getByLabel("Email").fill("recovery@example.test");
  await page.getByRole("button", { name: "Send recovery code" }).click();
  await expect(page.getByRole("status")).toContainText("If the account");
  // Passive GETs cannot exchange a provider token; only a validated same-origin POST does.
  await page.goto("/en/account?code=987654");
  const setup = page.getByRole("region", { name: "Set password" });
  await expect(setup.getByLabel("Code", { exact: true })).toHaveValue("");
  await setup.getByLabel("Email").fill("recovery@example.test");
  await setup.getByLabel("Code", { exact: true }).fill("987654");
  await setup.getByLabel("New password", { exact: true }).fill("synthetic-reset-password");
  await setup.getByLabel("Confirm password").fill("synthetic-reset-password");
  await setup.getByRole("button", { name: "Set password" }).click();
  await expect(page).toHaveURL(/\/en\/login\?reset=1$/);
  await page.getByLabel("Email").fill("recovery@example.test");
  await page.getByLabel("Password").fill("synthetic-reset-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/en\/settings$/);
});

test("an invited user sets a password and can sign in only after scoped owner activation", async ({ browser }) => {
  const owner = await browser.newContext({ baseURL: origin, storageState: sessionState("owner-admin") });
  const recipient = await browser.newContext({ baseURL: origin });
  try {
    const admin = await owner.newPage();
    await admin.goto("/en/settings/roles");
    const invite = admin.getByRole("region", { name: "Invite staff" });
    await invite.getByLabel("Email").fill("invited@example.test");
    await invite.getByLabel("Staff name").fill("Synthetic Invited Staff");
    await invite.getByRole("combobox").selectOption("cashier");
    await invite.getByRole("button", { name: "Send invitation" }).click();
    const staff = admin.getByRole("listitem").filter({ has: admin.getByRole("heading", { name: "Synthetic Invited Staff" }) });
    await expect(staff.getByText(/^cashier \u00b7 pending$/)).toBeVisible();
    const page = await recipient.newPage();
    await page.goto("/en/account");
    const setup = page.getByRole("region", { name: "Set password" });
    await setup.getByLabel("Email").fill("invited@example.test");
    await setup.getByRole("combobox").selectOption("invite");
    await setup.getByLabel("Code", { exact: true }).fill("123456");
    await setup.getByLabel("New password", { exact: true }).fill("synthetic-new-password");
    await setup.getByLabel("Confirm password").fill("synthetic-new-password");
    await setup.getByRole("button", { name: "Set password" }).click();
    await expect(page).toHaveURL(/\/en\/login\?reset=1$/);
    await page.getByLabel("Email").fill("invited@example.test");
    await page.getByLabel("Password").fill("synthetic-new-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/login\?failed=1$/);
    await staff.getByRole("combobox").nth(1).selectOption("active");
    await staff.getByRole("button", { name: "Save role for Synthetic Invited Staff" }).click();
    // Wait for the server-rendered membership, not the select option (which always contains "active").
    await expect(staff.getByText(/^cashier \u00b7 active$/)).toBeVisible();
    await page.getByLabel("Email").fill("invited@example.test");
    await page.getByLabel("Password").fill("synthetic-new-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/en\/settings$/);
    await expect(page.getByRole("link", { name: "Manage campus roles" })).toHaveCount(0);
  } finally {
    await owner.close();
    await recipient.close();
  }
});
