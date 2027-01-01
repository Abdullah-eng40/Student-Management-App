import { expect, test, type Page } from "@playwright/test";
import { sessionState } from "../admissions-promotion/session-state";
import { classDate, classes } from "./fixtures";

const passphrase = "synthetic-catalog-passphrase";
async function unlock(page: Page, name: "Enroll this device" | "Unlock device") {
  await page.getByLabel("Offline passphrase").fill(passphrase);
  await page.getByRole("button", { name }).click();
  await expect(page.getByText("Trusted device", { exact: true })).toBeVisible();
}

test("adding a trusted class calendar preserves roster and queued work across a cold offline reopen", async ({ browser }) => {
  const context = await browser.newContext({ storageState: sessionState("registrar"), viewport: { width: 360, height: 800 } });
  try {
    const page = await context.newPage();
    const title = "Synthetic paused draft before class calendar";
    await page.goto("/en/settings/sync");
    await unlock(page, "Enroll this device");
    await page.getByLabel("Class to save").selectOption("30000000-0000-4000-8000-000000000006");
    await page.getByRole("button", { name: "Save roster for offline use" }).click();
    await expect(page.getByText("Roster saved on this device.")).toBeVisible();
    await page.getByRole("button", { name: "Pause notice sync" }).click();
    await expect(page.getByRole("button", { name: "Resume notice sync" })).toBeVisible();

    await page.goto("/en/announcements");
    await unlock(page, "Unlock device");
    await context.setOffline(true);
    await page.getByText("Create offline draft", { exact: true }).click();
    const draft = page.getByRole("region", { name: "Active notices" });
    await draft.getByLabel("Title", { exact: true }).fill(title);
    await draft.getByLabel("Description", { exact: true }).fill("Synthetic pre-existing encrypted work");
    const future = new Date(Date.now() + 3_600_000);
    await draft.getByLabel("Expiry (device time)").fill(
      new Date(future.getTime() - future.getTimezoneOffset() * 60_000).toISOString().slice(0, 16),
    );
    await draft.getByRole("button", { name: "Save local draft" }).click();
    await expect(draft.getByText("Draft queued, not published.")).toBeVisible();
    await context.setOffline(false);

    await page.goto("/en/settings/sync");
    await unlock(page, "Unlock device");
    await expect(page.getByRole("region", { name: "Recent changes" }).getByText(title)).toBeVisible();
    await page.getByLabel("Catalog date").fill(classDate);
    await page.getByRole("button", { name: "Save class calendar" }).click();
    await expect(page.getByText("Class calendar saved on this device.")).toBeVisible();

    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    await page.goto("/en/classes");
    await expect(page).toHaveURL(/\/en\/offline$/);
    await expect(page.getByText(classes.promoted.label, { exact: true })).toHaveCount(0);
    await unlock(page, "Unlock device");
    const saved = page.getByRole("region", { name: "Saved class calendar" });
    await expect(saved.getByText(classes.promoted.label, { exact: true })).toBeVisible();
    await expect(saved.getByText("Saved calendar may be out of date.")).toBeVisible();
    await expect(saved.getByRole("button")).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Offline roster" }).getByText("Test Withdrawal Verification")).toBeVisible();

    await context.setOffline(false);
    await page.goto("/en/settings/sync");
    await unlock(page, "Unlock device");
    await expect(page.getByRole("region", { name: "Recent changes" }).getByText(title)).toBeVisible();
    await page.getByRole("button", { name: "Resume notice sync" }).click();
    await expect(page.getByText("acknowledged", { exact: true })).toBeVisible();
    const response = await context.request.get("/api/v1/announcements?q=" + encodeURIComponent(title));
    expect(await response.json()).toMatchObject({ data: [{ title }] });
  } finally {
    await context.close();
  }
});
