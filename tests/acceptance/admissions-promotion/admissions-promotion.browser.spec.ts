import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { applications, classes, cohort, historicalTransfer, origin, years } from "./fixtures";
import { sessionState } from "./session-state";

test("FR-STU-005 redirects anonymous admissions visitors to sign-in", async ({ page }) => {
  await page.goto("/en/admissions");
  await expect(page).toHaveURL(/\/en\/login(?:\?|$)/);
});

test("FR-STU-005 registrar records and advances an enquiry from intake", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: origin, storageState: sessionState("registrar") });
  try {
    const page = await context.newPage();
    await page.goto("/en/admissions");
    await page.getByLabel("Applicant name").fill("Test Browser Enquiry");
    await page.getByLabel("Intake source").fill("Walk-in");
    await page.getByLabel("Intake class").selectOption(classes.promoted.id);
    await page.getByRole("button", { name: "Record enquiry" }).click();
    await expect(page.getByRole("heading", { name: "Test Browser Enquiry" })).toBeVisible();
    await page.getByLabel("Change status").selectOption("application");
    await page.getByRole("button", { name: "Save status" }).click();
    const history = page.getByRole("region", { name: "Status history" });
    await expect(history.getByText("Enquiry", { exact: true })).toBeVisible();
    await expect(history.getByText("Application", { exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});

test("admissions intake saves only after reconnecting and explicitly retrying", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: origin, storageState: sessionState("registrar") });
  const name = "Test Offline Intake";
  try {
    const page = await context.newPage();
    await page.goto("/en/admissions");
    await page.getByLabel("Applicant name").fill(name);
    await page.getByLabel("Intake class").selectOption(classes.promoted.id);
    await context.setOffline(true);
    const submit = page.getByRole("button", { name: "Record enquiry" });
    const form = page.locator("form").filter({ has: submit });
    await submit.click();
    await expect(form.getByRole("alert")).toBeVisible();
    await expect(page.getByLabel("Applicant name")).toHaveValue(name);

    await context.setOffline(false);
    const find = () => context.request.get("/api/v1/admissions", { params: { q: name } });
    const beforeRetry = await find();
    expect(beforeRetry.ok()).toBe(true);
    expect((await beforeRetry.json()).data).toEqual([]);
    await submit.click();
    await expect(page.getByRole("heading", { name })).toBeVisible();
    const saved = await find();
    expect(saved.ok()).toBe(true);
    expect((await saved.json()).data).toEqual([expect.objectContaining({ name, status: "enquiry" })]);
  } finally {
    await context.close();
  }
});

test("FR-STU-006 registrar previews mixed rollover without approval access", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: origin, storageState: sessionState("registrar") });
  try {
    const page = await context.newPage();
    await page.goto("/en/admissions");
    await page.getByRole("link", { name: "Year rollover" }).click();
    await page.getByLabel("Source academic year").selectOption({ label: years.source.label });
    await page.getByLabel("Target academic year").selectOption({ label: years.target.label });
    await page.getByLabel(`Map ${classes.source.label}`).selectOption({ label: classes.promoted.label });

    const row = (name: string) => page.getByRole("row").filter({ hasText: name });
    await row(cohort.repeat.name).getByLabel("Disposition").selectOption({ label: "Repeat" });
    await row(cohort.repeat.name).getByLabel("Target class").selectOption({ label: classes.repeated.label });
    await row(cohort.hold.name).getByLabel("Disposition").selectOption({ label: "Hold" });
    await row(cohort.graduate.name).getByLabel("Disposition").selectOption({ label: "Graduate" });
    await page.getByRole("button", { name: "Preview rollover" }).click();

    const preview = page.getByRole("region", { name: "Rollover preview" });
    for (const [student, label] of [
      [cohort.promote, "Promote"], [cohort.repeat, "Repeat"], [cohort.hold, "Hold"],
      [cohort.graduate, "Graduate"], [cohort.unmapped, "Unmapped"],
    ] as const) {
      const previewRow = preview.getByRole("row").filter({ hasText: student.name });
      await expect(previewRow.getByRole("cell", { name: label, exact: true })).toBeVisible();
    }
    const enabledApproval = page.getByRole("button", { name: "Approve rollover" })
      .and(page.locator(":enabled:not([aria-disabled='true'])"));
    await expect(enabledApproval).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("FR-STU-006 certificate prints the effective transfer date and historical classes", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: origin, storageState: sessionState("registrar") });
  try {
    const page = await context.newPage();
    await page.goto(`/en/students/${historicalTransfer.studentId}`);
    await page.getByRole("button", { name: "Preview transfer certificate" }).click();

    const certificate = page.getByRole("dialog", { name: "Transfer certificate" });
    await expect(certificate.getByText(historicalTransfer.name, { exact: true })).toBeVisible();
    await expect(certificate.getByText(historicalTransfer.fromClass, { exact: true })).toBeVisible();
    await expect(certificate.getByText(historicalTransfer.toClass, { exact: true })).toBeVisible();
    await expect(certificate.getByText(`Effective date ${historicalTransfer.effectiveDateLabel}`)).toBeVisible();
    await expect(certificate.getByText(`Effective date ${historicalTransfer.recordedDateLabel}`)).toHaveCount(0);
    await page.emulateMedia({ media: "print" });
    await expect(certificate.getByText(`Effective date ${historicalTransfer.effectiveDateLabel}`)).toBeVisible();
  } finally {
    await context.close();
  }
});

test("admission confirmation and withdrawal certificate print from the scoped records", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: origin, storageState: sessionState("approver") });
  try {
    const page = await context.newPage();
    const application = applications.accepted;
    const converted = await context.request.post("/api/v1/admissions", {
      headers: { Origin: origin, "Idempotency-Key": randomUUID() },
      data: { action: "convert", applicationId: application.id, admissionNo: application.admissionNo },
    });
    expect(converted.ok()).toBe(true);
    const { data: { studentId } } = await converted.json();
    await page.goto(`/en/admissions/${application.id}`);
    await page.getByRole("button", { name: "Preview admission letter" }).click();
    const letter = page.getByRole("dialog", { name: "Admission confirmation" });
    await expect(letter.getByText(application.admissionNo, { exact: true })).toBeVisible();
    await page.emulateMedia({ media: "print" });
    await expect(letter.getByText("Test School A", { exact: true })).toBeVisible();
    await page.emulateMedia({ media: "screen" });
    await letter.getByRole("button", { name: "Close" }).click();
    await page.getByRole("link", { name: "Student record" }).click();
    await expect(page).toHaveURL(new RegExp(`students/${studentId}$`));
    const today = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: "Asia/Karachi" }).format(new Date());
    await page.getByLabel("Withdrawal date").fill(today);
    await page.getByLabel("Withdrawal reason").fill("Test family relocation");
    await page.getByRole("button", { name: "Record withdrawal" }).click();
    await page.getByRole("button", { name: "Preview withdrawal certificate" }).click();
    const certificate = page.getByRole("dialog", { name: "Withdrawal certificate" });
    await expect(certificate.getByText("Test family relocation", { exact: true })).toBeVisible();
    await page.emulateMedia({ media: "print" });
    await expect(certificate.getByText(application.admissionNo, { exact: true })).toBeVisible();

    const reader = await browser.newContext({ baseURL: origin, storageState: sessionState("other-school") });
    try {
      const response = await reader.request.get(`/api/v1/students/${studentId}`);
      expect(response.status()).toBe(404);
      const document = await reader.newPage();
      await document.goto(`/en/students/${studentId}`);
      await expect(document.getByRole("button", { name: "Preview withdrawal certificate" })).toHaveCount(0);
    } finally {
      await reader.close();
    }
  } finally {
    await context.close();
  }
});
