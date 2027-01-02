import { expect, test } from "@playwright/test";
import { origin, syntheticLogin } from "./fixtures";
import { sessionState } from "./session-state";

test("sign-in uses the isolated Auth provider and exposes only the authorized settings", async ({ page }) => {
  await page.goto("/en/login");
  await page.getByLabel("Email").fill(syntheticLogin.email);
  await page.getByLabel("Password").fill(syntheticLogin.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/en\/settings$/);
  await expect(page.getByText("Test School A · a1", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Manage campus roles" })).toHaveCount(0);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/en\/login$/);
  await page.goto("/en/settings");
  await expect(page).toHaveURL(/\/en\/login$/);
});

test("authorized settings can switch campus and unreleased admissions stay hidden", async ({ browser }) => {
  const owner = await browser.newContext({ baseURL: origin, storageState: sessionState("owner") });
  const gated = await browser.newContext({ baseURL: origin, storageState: sessionState("gated") });
  try {
    const page = await owner.newPage();
    await page.goto("/en/settings");
    await page.getByRole("button", { name: "Switch to Test School A, a2" }).click();
    await expect(page.getByText("Test School A · a2", { exact: true })).toBeVisible();
    const prerelease = await gated.newPage();
    await prerelease.goto("/en/settings");
    await expect(prerelease.getByRole("link", { name: "Admissions" })).toHaveCount(0);
    await prerelease.goto("/en/admissions");
    await expect(prerelease.getByRole("heading", { name: "Admissions", exact: true })).toHaveCount(0);
  } finally {
    await owner.close();
    await gated.close();
  }
});

test("owner settings shows an authorized campus overview, not other schools", async ({ browser }) => {
  const owner = await browser.newContext({ baseURL: origin, storageState: sessionState("owner-overview") });
  try {
    const page = await owner.newPage();
    await page.goto("/en/settings");
    const overview = page.getByRole("region", { name: "Authorized campus overview" });
    await expect(overview).toBeVisible();
    await expect(overview).toContainText("a1");
    await expect(overview).toContainText("a2");
    await expect(overview).not.toContainText("Test School B");
    await expect(overview).toContainText("Admissions");
  } finally {
    await owner.close();
  }
});