import { expect, test } from "@playwright/test";
import { origin } from "./fixtures";
import { advance } from "./review-fixtures";
import { sessionState } from "./session-state";

test("Admissions entry is scoped and the Home tab remains active in Urdu and mobile layouts", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: origin, storageState: sessionState("registrar") });
  try {
    const page = await context.newPage();
    for (const width of [320, 360, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/ur");
      await page.getByRole("link", { name: "داخلے", exact: true }).click();
      await expect(page).toHaveURL(/\/ur\/admissions$/);
      await expect(page.locator("html")).toHaveAttribute("lang", "ur");
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      await expect(page.getByRole("heading", { name: "داخلے" })).toBeVisible();
      await expect(page.locator('nav a[href="/ur"]')).toHaveAttribute("aria-current", "location");
      await expect(page.getByLabel("درخواست گزار کا نام")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
  } finally { await context.close(); }
  const gated = await browser.newContext({ baseURL: origin, storageState: sessionState("gated") });
  try {
    const page = await gated.newPage();
    await page.goto("/en");
    await expect(page.getByRole("link", { name: "Admissions", exact: true })).toHaveCount(0);
  } finally { await gated.close(); }
});

test("Admission results page through all 101 matching applications", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: origin, storageState: sessionState("other-campus") });
  try {
    const page = await context.newPage();
    await page.goto("/en/admissions?q=Synthetic+paging");
    await expect(page.locator(".admissions-list > li")).toHaveCount(100);
    await page.getByRole("link", { name: "Next page" }).click();
    await expect(page.locator(".admissions-list > li")).toHaveCount(1);
    await expect(page.getByRole("link", { name: "Synthetic paging 101" })).toBeVisible();
    await page.getByRole("link", { name: "First page" }).click();
    await expect(page.locator(".admissions-list > li")).toHaveCount(100);
  } finally { await context.close(); }
});

test("A 2,000-student rollover uses pages, remembers a repeat decision and prevents early approval", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: origin, storageState: sessionState("other-campus") });
  try {
    const page = await context.newPage();
    await page.goto("/en/admissions/rollover");
    await page.getByLabel("Source academic year").selectOption(advance.sourceYear);
    await page.getByLabel("Target academic year").selectOption(advance.targetYear);
    await page.getByLabel("Map Synthetic source").selectOption(advance.targetClass);
    const first = page.getByRole("row").filter({ has: page.getByRole("rowheader", { name: "Synthetic advance 1", exact: true }) });
    await first.getByLabel("Disposition").selectOption("repeat");
    await first.getByLabel("Target class").selectOption(advance.targetClass);
    await page.locator("form").getByRole("button", { name: "Next page" }).click();
    await page.locator("form").getByRole("button", { name: "Previous page" }).click();
    await expect(first.getByLabel("Disposition")).toHaveValue("repeat");
    await page.getByRole("button", { name: "Preview rollover", exact: true }).click();
    const preview = page.getByRole("region", { name: "Rollover preview" });
    await expect(preview.getByText(/Approval available on/)).toBeVisible();
    await expect(preview.getByRole("button", { name: "Approve rollover" })).toBeDisabled();
    await expect(preview.locator("tbody tr")).toHaveCount(50);
    await expect(preview.getByRole("status").filter({ hasText: "Page 1 of 40" })).toBeVisible();
  } finally { await context.close(); }
});
