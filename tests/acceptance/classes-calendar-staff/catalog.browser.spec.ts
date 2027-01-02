import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { origin } from "../admissions-promotion/fixtures";
import { sessionState } from "../admissions-promotion/session-state";
import { classDate, classNames, classes, years } from "./fixtures";

test("staff workspace keeps historical and active allocations distinguishable", async ({ browser }) => {
  const editor = await browser.newContext({ storageState: sessionState("registrar") });
  const viewer = await browser.newContext({ storageState: sessionState("academic-coordinator"), viewport: { width: 320, height: 760 } });
  try {
    for (const person of [
      { name: classNames.historical, startsOn: "2026-09-01", endsOn: "2026-10-01" },
      { name: classNames.current, startsOn: "2026-11-01", endsOn: undefined },
    ]) {
      const headers = () => ({ Origin: origin, "Idempotency-Key": randomUUID() });
      const created = await editor.request.post(origin + "/api/v1/staff", {
        headers: headers(), data: { name: person.name, employeeNo: randomUUID() },
      });
      expect(created.status()).toBe(201);
      const payload: { data: { id: string } } = await created.json();
      const assigned = await editor.request.post(origin + "/api/v1/assignments", {
        headers: headers(), data: { classId: classes.promoted.id, staffId: payload.data.id,
          startsOn: person.startsOn, endsOn: person.endsOn },
      });
      expect(assigned.status()).toBe(201);
    }
    const page = await viewer.newPage();
    await page.goto(origin + "/en/staff?view=assignments&date=" + classDate);
    await expect(page.getByRole("heading", { name: "Staff", exact: true })).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: classNames.historical })).toContainText("Historical");
    await expect(page.getByRole("listitem").filter({ hasText: classNames.current })).toContainText("Active");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.goto(origin + "/en/classes?record=" + classes.promoted.id + "&date=" + classDate);
    await expect(page.getByText("Active assignments: 1")).toBeVisible();
  } finally {
    await editor.close();
    await viewer.close();
  }
});

test("registrar creates, updates and archives a class through the management UI", async ({ browser }) => {
  const context = await browser.newContext({ storageState: sessionState("registrar"), viewport: { width: 390, height: 800 } });
  try {
    const page = await context.newPage();
    await page.goto(origin + "/en/classes");
    const create = page.locator(".catalog-create");
    await create.getByText("Add record", { exact: true }).click();
    await create.getByLabel("Name", { exact: true }).fill("Synthetic Browser Grade");
    await create.getByRole("combobox", { name: "Academic year", exact: true }).selectOption(years.target.id);
    await create.getByRole("button", { name: "Save", exact: true }).click();
    const grade = page.getByRole("listitem").filter({ hasText: "Synthetic Browser Grade" });
    await expect(grade).toBeVisible();
    await grade.getByText("Edit", { exact: true }).click();
    await grade.getByLabel("Name", { exact: true }).fill("Browser Grade Updated");
    await grade.getByRole("button", { name: "Save", exact: true }).click();
    const updated = page.getByRole("listitem").filter({ hasText: "Browser Grade Updated" });
    await expect(updated).toBeVisible();
    await updated.getByText("Archive", { exact: true }).click();
    await updated.getByRole("button", { name: "Confirm archive" }).click();
    await expect(updated).toHaveCount(0);
    await page.getByRole("link", { name: "Archived", exact: true }).click();
    await expect(updated).toContainText("Archived");
  } finally { await context.close(); }
});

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
