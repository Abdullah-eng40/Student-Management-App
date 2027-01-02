import { expect, test } from "@playwright/test";
import { sessionState } from "../admissions-promotion/session-state";
import { pullSchema, workspaceKey } from "../../../src/lib/offline/contracts";
import { announcements, campusDraft, mutation, oneMinute, origin } from "./fixtures";

test("FR-COM-001 protects the notice workspace and excludes withdrawn and expired cached notices", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: origin, storageState: sessionState("approver") });
  try {
    const page = await context.newPage();
    await page.clock.install();
    await page.goto("/en/announcements");
    const active = page.getByRole("region", { name: "Active notices" });
    await expect(active).toBeVisible();

    async function publish(title: string, minutes: number) {
      const draft = await context.request.post(announcements, mutation(campusDraft(title, new Date(Date.now() + minutes * oneMinute).toISOString())));
      expect(draft.ok()).toBe(true);
      const { data: { id, version } } = await draft.json();
      const response = await context.request.post(announcements, mutation({ action: "publish", noticeId: id, version }));
      expect(response.ok()).toBe(true);
      return id;
    }

    const expires = "Synthetic cached notice that expires";
    const remains = "Synthetic cached notice that remains";
    const withdrawn = "Synthetic notice that is withdrawn";
    await publish(expires, 5);
    await publish(remains, 30);
    const withdrawnId = await publish(withdrawn, 30);

    // Exercise the trusted-device flow before checking the private projection.
    await page.goto("/en/settings/sync");
    await expect(page.getByLabel("Offline passphrase")).toBeVisible();
    await page.getByLabel("Offline passphrase").fill("synthetic-notice-cache-only");
    await page.getByRole("button", { name: "Enroll this device" }).click();
    await expect(page.getByText("Trusted device", { exact: true })).toBeVisible();
    await page.goto("/en/announcements");
    // The encryption key intentionally never survives a full document reload.
    await expect(page.getByText("Offline vault locked", {exact:true})).toBeVisible();
    await page.getByLabel("Offline passphrase").fill("synthetic-notice-cache-only");
    await page.getByRole("button", {name:"Unlock device"}).click();
    await expect(page.getByText("Offline copy synced", {exact:true})).toBeVisible();
    await expect(active.getByText(withdrawn, { exact: true })).toBeVisible();
    const response = await context.request.post(announcements, mutation({ action: "withdraw", noticeId: withdrawnId }));
    expect(response.ok()).toBe(true);
    await page.reload();
    await expect(page.getByText("Offline vault locked", {exact:true})).toBeVisible();
    await page.getByLabel("Offline passphrase").fill("synthetic-notice-cache-only");
    // "Offline copy synced" can refer to the previous projection. Wait for a
    // successful journal pull after unlock, then for its exclusive persistence lock.
    const refreshed = page.waitForResponse(response => {
      const url = new URL(response.url());
      return response.ok() && url.pathname === "/api/v1/sync/pull" && url.searchParams.has("cursor");
    });
    await page.getByRole("button", {name:"Unlock device"}).click();
    const journal = pullSchema.parse((await (await refreshed).json()).data);
    await page.evaluate(async name => { await navigator.locks.request(name, () => {}); },
      "school-admin-offline:" + workspaceKey(journal.device.scope));
    await expect(page.getByText("Offline copy synced", {exact:true})).toBeVisible();
    await expect(active.getByText(withdrawn, { exact: true })).toHaveCount(0);
    await expect(active.getByText(expires, { exact: true })).toBeVisible();
    await expect(active.getByText(remains, { exact: true })).toBeVisible();

    // Hold a real completed journal response at the browser boundary. A response
    // issued online can arrive at the sync runner after the device disconnects.
    await page.evaluate(() => {
      const fetchOriginal = window.fetch.bind(window);
      window.fetch = async (...args) => {
        const result = await fetchOriginal(...args);
        if (String(args[0]).startsWith("/api/v1/sync/pull?")) {
          window.fetch = fetchOriginal;
          document.documentElement.dataset.testPullHeld = "true";
          await new Promise<void>(resolve => window.addEventListener("test-release-pull", () => resolve(), { once:true }));
        }
        return result;
      };
      window.dispatchEvent(new Event("focus"));
    });
    await page.clock.runFor(30_000);
    await expect(page.locator("html")).toHaveAttribute("data-test-pull-held", "true");
    await context.setOffline(true);
    await page.clock.fastForward(6 * oneMinute);
    await page.evaluate(() => window.dispatchEvent(new Event("test-release-pull")));
    await expect(active.getByText(expires, { exact: true })).toHaveCount(0);
    await expect(active.getByText(withdrawn, { exact: true })).toHaveCount(0);
    await expect(active.getByText(remains, { exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});

test("an anonymous browser is sent to the locale-relative sign-in page", async ({ page }) => {
  await page.goto("/en/announcements");
  await expect(page).toHaveURL(/\/en\/login(?:\?|$)/);
});
