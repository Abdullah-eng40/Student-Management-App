import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { origin } from "../admissions-promotion/fixtures";
import { sessionState } from "../admissions-promotion/session-state";
import { classDate, classNames } from "./fixtures";

test("authorized school holiday is visible on mobile and scoped to the active campus", async ({ browser }) => {
  const registrar = await browser.newContext({ storageState: sessionState("registrar"), viewport: { width: 360, height: 760 } });
  const secondary = await browser.newContext({ storageState: sessionState("other-campus") });
  try {
    const inserted = await registrar.request.post(origin + "/api/v1/calendar", {
      headers: { Origin: origin, "Idempotency-Key": randomUUID() },
      data: { date: classDate, name: classNames.holiday, isWorking: false },
    });
    expect(inserted.status()).toBe(201);
    const page = await registrar.newPage();
    await page.goto(origin + "/en/classes?view=calendar&date=" + classDate);
    await expect(page.getByRole("heading", { name: "Classes", exact: true })).toBeVisible();
    await expect(page.getByText(classNames.holiday)).toBeVisible();
    await expect(page.getByText("Non-working day", { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await page.goto(origin + "/ur/classes?view=calendar&date=" + classDate);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByText(classNames.holiday)).toBeVisible();
    const other = await secondary.newPage();
    await other.goto(origin + "/en/classes?view=calendar&date=" + classDate);
    await expect(other.getByText(classNames.holiday)).toHaveCount(0);
  } finally {
    await registrar.close();
    await secondary.close();
  }
});
