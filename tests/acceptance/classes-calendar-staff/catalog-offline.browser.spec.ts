import { expect, test } from "@playwright/test";
import { sessionState } from "../admissions-promotion/session-state";
import { classDate, classes } from "./fixtures";

test("class calendar is saved separately and only readable after unlocking on a cold offline reopen", async ({ browser }) => {
  const context = await browser.newContext({ storageState: sessionState("registrar"), viewport: { width: 360, height: 800 } });
  const passphrase = "synthetic-catalog-passphrase";
  try {
    const page = await context.newPage();
    await page.goto("/en/settings/sync");
    await page.getByLabel("Offline passphrase").fill(passphrase);
    await page.getByRole("button", { name: "Enroll this device" }).click();
    await expect(page.getByText("Trusted device", { exact: true })).toBeVisible();
    await page.getByLabel("Catalog date").fill(classDate);
    await page.getByRole("button", { name: "Save class calendar" }).click();
    await expect(page.getByText("Class calendar saved on this device.")).toBeVisible();
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    await page.goto("/en/classes");
    await expect(page).toHaveURL(/\/en\/offline$/);
    await expect(page.getByText(classes.promoted.label, { exact: true })).toHaveCount(0);
    await page.getByLabel("Offline passphrase").fill(passphrase);
    await page.getByRole("button", { name: "Unlock device" }).click();
    const saved = page.getByRole("region", { name: "Saved class calendar" });
    await expect(saved.getByText(classes.promoted.label, { exact: true })).toBeVisible();
    await expect(saved.getByText("Saved calendar may be out of date.")).toBeVisible();
    await expect(saved.getByRole("button")).toHaveCount(0);
  } finally {
    await context.close();
  }
});
