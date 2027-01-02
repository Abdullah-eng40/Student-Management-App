import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { pushSchema } from "../../../src/lib/offline/contracts";
import { origin, syntheticLogin } from "../admissions-promotion/fixtures";
import { sessionState } from "../admissions-promotion/session-state";
import { announcements, campusDraft, mutation } from "./fixtures";

const passphrase = "synthetic-pending-passphrase";

async function unlock(page: Page, button: string) {
  await page.getByLabel("Offline passphrase").fill(passphrase);
  await page.getByRole("button", { name: button }).click();
  await expect(page.getByText("Trusted device", { exact: true })).toBeVisible();
}

async function signIn(page: Page) {
  await page.getByLabel("Email").fill(syntheticLogin.email);
  await page.getByLabel("Password").fill(syntheticLogin.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/en\/settings$/);
}

async function queueDraft(context: BrowserContext, page: Page, title: string) {
  await page.goto("/en/settings/sync");
  await unlock(page, "Enroll this device");
  await page.getByRole("button", { name: "Pause notice sync" }).click();
  await expect(page.getByRole("button", { name: "Resume notice sync" })).toBeVisible();
  await page.goto("/en/announcements");
  await unlock(page, "Unlock device");
  await context.setOffline(true);
  await page.getByText("Create offline draft", { exact: true }).click();
  const form = page.getByRole("region", { name: "Active notices" });
  await form.getByLabel("Title", { exact: true }).fill(title);
  await form.getByLabel("Description", { exact: true }).fill("Synthetic draft kept in its original workspace.");
  const expiry = new Date(Date.now() + 3_600_000);
  await form.getByLabel("Expiry (device time)").fill(new Date(expiry.getTime() - expiry.getTimezoneOffset() * 60_000).toISOString().slice(0, 16));
  await form.getByRole("button", { name: "Save local draft" }).click();
  await expect(form.getByText("Draft queued, not published.")).toBeVisible();
  await context.setOffline(false);
}

test("sign-out warns about pending work and keeps it locked for the original actor", async ({ browser }) => {
  // Sign out of a fresh session so the shared seeded registrar session remains available to other cases.
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.goto("/en/login");
    await signIn(page);
    const title = "Synthetic draft retained after sign-out";
    await queueDraft(context, page, title);
    await page.goto("/en/settings");
    const signOut = page.getByRole("button", { name: "Sign out" });
    const dismissed = page.waitForEvent("dialog");
    const cancel = signOut.click();
    const warning = await dismissed;
    expect(warning.message()).toContain("Unsynced changes will remain locked in this workspace");
    await warning.dismiss();
    await cancel;
    await expect(page).toHaveURL(/\/en\/settings$/);
    const accepted = page.waitForEvent("dialog");
    const leave = signOut.click();
    await (await accepted).accept();
    await leave;
    await expect(page).toHaveURL(/\/en\/login/);
    await signIn(page);
    await page.goto("/en/settings/sync");
    await expect(page.getByText("Offline vault locked", { exact: true })).toBeVisible();
    await expect(page.getByText(title, { exact: true })).toHaveCount(0);
    await unlock(page, "Unlock device");
    await expect(page.getByRole("region", { name: "Recent changes" }).getByText(title, { exact: true })).toBeVisible();
  } finally { await context.close(); }
});

test("a real server replay conflict preserves the local draft across journal pulls and reload", async ({ browser }) => {
  const context = await browser.newContext({ storageState: sessionState("approver") });
  try {
    const page = await context.newPage();
    const local = "Synthetic local draft in conflict";
    const competing = "Synthetic competing receipt draft";
    await queueDraft(context, page, local);
    await page.goto("/en/settings/sync");
    await unlock(page, "Unlock device");
    await page.route("**/api/v1/sync/push", async route => {
      const body = pushSchema.parse(route.request().postDataJSON());
      const response = await context.request.post("/api/v1/sync/push", {
        headers: { Origin: origin },
        data: { ...body, mutations: body.mutations.map(entry => ({ ...entry, payload: { ...entry.payload, title: competing } })) },
      });
      expect(await response.json()).toMatchObject({ data: [{ state: "acknowledged" }] });
      await route.continue();
    }, { times: 1 });
    await page.getByRole("button", { name: "Resume notice sync" }).click();
    const recent = page.getByRole("region", { name: "Recent changes" });
    await expect(recent.getByText("conflict", { exact: true })).toBeVisible();
    const published = await context.request.post(announcements, mutation(campusDraft("Synthetic concurrent journal notice")));
    const { data: { id, version } } = await published.json();
    const pulled = page.waitForResponse(async response => {
      if (!response.url().includes("/api/v1/sync/pull?") || !response.ok()) return false;
      const body = await response.json();
      return body.data.changes.some((change: { entityId: string }) => change.entityId === id);
    });
    expect((await context.request.post(announcements, mutation({ action: "publish", noticeId: id, version }))).ok()).toBe(true);
    await page.getByRole("button", { name: "Sync now" }).click();
    expect(await (await pulled).json()).toMatchObject({ data: { changes: expect.arrayContaining([expect.objectContaining({ entityId: id })]) } });
    await page.reload();
    await unlock(page, "Unlock device");
    await expect(recent.getByText(local, { exact: true })).toBeVisible();
    await expect(recent.getByText("conflict", { exact: true })).toBeVisible();
    expect(await (await context.request.get(`${announcements}?q=${encodeURIComponent(local)}`)).json()).toMatchObject({ data: [] });
    expect(await (await context.request.get(`${announcements}?q=${encodeURIComponent(competing)}`)).json()).toMatchObject({ data: [{ title: competing }] });
  } finally { await context.close(); }
});
