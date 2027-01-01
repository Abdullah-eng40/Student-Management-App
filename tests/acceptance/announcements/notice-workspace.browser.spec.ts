import { expect, test } from "@playwright/test";
import { sessionState } from "../admissions-promotion/session-state";
import { oneMinute, origin } from "./fixtures";

test("a registrar drafts a notice and an approver publishes and withdraws it through the workspace", async ({ browser }) => {
  const registrar = await browser.newContext({ baseURL: origin, storageState: sessionState("registrar"), viewport: { width: 360, height: 800 } });
  const approver = await browser.newContext({ baseURL: origin, storageState: sessionState("approver") });
  const title = "Synthetic workspace notice";
  try {
    const edit = await registrar.newPage();
    await edit.goto("/en/announcements");
    await edit.getByText("New notice", { exact: true }).click();
    await edit.getByLabel("Title", { exact: true }).fill(title);
    await edit.getByLabel("Description").fill("Synthetic notice prepared for review.");
    const expiry = new Date(Date.now() + 30 * oneMinute);
    const localTime = new Date(expiry.getTime() - expiry.getTimezoneOffset() * oneMinute).toISOString().slice(0, 16);
    await edit.getByLabel("Expiry (device time)").fill(localTime);
    await edit.getByRole("button", { name: "Save draft" }).click();
    await expect(edit.getByRole("heading", { name: title })).toBeVisible();
    await expect(edit.getByRole("button", { name: "Publish now" })).toHaveCount(0);

    const review = await approver.newPage();
    await review.goto(edit.url());
    await expect(review.getByRole("region", { name: "Notice preview" })).toContainText("Synthetic notice prepared for review.");
    await review.getByRole("button", { name: "Publish now" }).click();
    await expect(review.getByRole("button", { name: "Withdraw notice" })).toBeVisible();
    const calendar = await approver.newPage();
    await calendar.goto("/en/announcements?view=calendar");
    await expect(calendar.getByRole("region", { name: "Active notices" }).getByText(title, { exact: true })).toBeVisible();
    await expect(calendar.getByRole("link", { name: "Calendar" })).toHaveAttribute("aria-current", "page");
    await review.getByRole("button", { name: "Withdraw notice" }).click();
    await expect(review.getByRole("region", { name: "Notice preview" })).toContainText("Withdrawn");
    await calendar.reload();
    await expect(calendar.getByText(title, { exact: true })).toHaveCount(0);
  } finally {
    await Promise.all([registrar.close(), approver.close()]);
  }
});
