import { test, expect } from "@playwright/test";
import { sessionState } from "../admissions-promotion/session-state";
test("trusted partition requires the passphrase after reload and supports locking", async ({ browser }) => {
  const context = await browser.newContext({storageState:sessionState("approver")});
  try {
    const page = await context.newPage();
    await page.goto("/en/settings/sync");
    await page.getByLabel("Offline passphrase").fill("synthetic-offline-passphrase");
    await page.getByRole("button",{name:"Enroll this device"}).click();
    await expect(page.getByText("Trusted device",{exact:true})).toBeVisible();
    await page.reload();
    await expect(page.getByText("Offline vault locked",{exact:true})).toBeVisible();
    await page.getByLabel("Offline passphrase").fill("wrong-passphrase");
    await page.getByRole("button",{name:"Unlock device"}).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await page.getByLabel("Offline passphrase").fill("synthetic-offline-passphrase");
    await page.getByRole("button",{name:"Unlock device"}).click();
    await expect(page.getByText("Trusted device",{exact:true})).toBeVisible();
    const second=await context.newPage();
    await second.goto("/en/settings/sync");
    await second.getByLabel("Offline passphrase").fill("synthetic-offline-passphrase");
    await second.getByRole("button",{name:"Unlock device"}).click();
    await expect(second.getByText("Trusted device",{exact:true})).toBeVisible();
    await expect(page.getByText("Offline vault locked",{exact:true})).toBeVisible();
    await second.getByRole("button",{name:"Lock device"}).click();
    await expect(second.getByText("Offline vault locked",{exact:true})).toBeVisible();
  } finally { await context.close(); }
});
