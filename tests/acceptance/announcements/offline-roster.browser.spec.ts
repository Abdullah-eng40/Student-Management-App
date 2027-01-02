import { expect, test } from "@playwright/test";
import { sessionState } from "../admissions-promotion/session-state";

test("downloaded roster can be searched only after unlocking on the offline shell", async ({ browser }) => {
  const context = await browser.newContext({ storageState: sessionState("registrar"), viewport: { width: 360, height: 800 } });
  try {
    const page = await context.newPage();
    const passphrase = "synthetic-roster-passphrase";
    await page.goto("/en/settings/sync");
    await expect(page.getByLabel("Offline passphrase")).toBeVisible();
    await page.getByLabel("Offline passphrase").fill(passphrase);
    await page.getByRole("button", { name: "Enroll this device" }).click();
    await expect(page.getByText("Trusted device", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Class to save")).toBeVisible();
    await page.getByLabel("Class to save").selectOption("30000000-0000-4000-8000-000000000006");
    await page.getByRole("button", { name: "Save roster for offline use" }).click();
    await expect(page.getByText("Roster saved on this device.")).toBeVisible();
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    await page.goto("/en/settings/sync");
    await expect(page).toHaveURL(/\/en\/offline$/);
    const roster = page.getByRole("region", { name: "Offline roster" });
    await expect(roster.getByText("Test Withdrawal Verification")).toHaveCount(0);
    await page.getByLabel("Offline passphrase").fill(passphrase);
    await page.getByRole("button", { name: "Unlock device" }).click();
    const search = roster.getByLabel("Search saved roster");
    await search.fill("TEST-WITHDRAW-ROLLBACK");
    await expect(roster.getByText("Test Withdrawal Verification")).toBeVisible();
    await expect(roster.getByText("Saved roster may be out of date.")).toBeVisible();
    await search.fill("TEST-A2");
    await expect(roster.getByText("No students match.")).toBeVisible();
  } finally { await context.close(); }
});
