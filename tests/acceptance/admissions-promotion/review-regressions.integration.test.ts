import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { expect, test } from "vitest";
import { api, data, expectDenied, record } from "./api-fixtures";
import { classes } from "./fixtures";
import { advance, postBoundary, schoolToday } from "./review-fixtures";

const admissions = "/api/v1/admissions";
const promotions = "/api/v1/promotions";
const operation = (body: object) => ({ data: body, headers: { "Idempotency-Key": randomUUID() } });

test("FR-STU-006 previews 2,000 scoped enrollments but refuses early promotion or graduation", async () => {
  const approver = await api("other-campus");
  const foreign = await api("approver");
  const body = { action: "preview", sourceYearId: advance.sourceYear, targetYearId: advance.targetYear,
    mappings: [{ fromClassId: advance.sourceClass, toClassId: advance.targetClass }],
    exceptions: [{ enrollmentId: advance.graduateEnrollment, disposition: "graduate" }] };
  await expectDenied(await foreign.post(promotions, { data: body }), 404);
  const preview = record(await data(await approver.post(promotions, { data: body })));
  expect(preview.rows).toHaveLength(advance.count);
  const approval = operation({ action: "approve", previewId: preview.previewId, enrollmentIds: [advance.enrollment, advance.graduateEnrollment] });
  await expectDenied(await approver.post(promotions, approval), 409);
  const history = await data(await approver.get("/api/v1/enrollments", { params: { studentId: advance.student } }));
  expect(history).toEqual([expect.objectContaining({ id: advance.enrollment, yearId: advance.sourceYear })]);
  expect(await data(await approver.get(`/api/v1/students/${advance.graduateStudent}`))).toMatchObject({ status: "active" });
  const withdrawal = operation({ action: "withdraw", effectiveDate: schoolToday(), reason: "Synthetic before rollover" });
  await data(await approver.post(`/api/v1/students/${advance.student}`, withdrawal));
  expect(await data(await approver.get(`/api/v1/students/${advance.student}`))).toMatchObject({ status: "withdrawn" });
}, 30_000);

test("FR-STU-005 two different operation IDs cannot consume an accepted application twice", async () => {
  const registrar = await api("registrar");
  const approver = await api("approver");
  const other = await api("approver");
  const created = record(await data(await registrar.post(admissions, operation({
    action: "create", name: "Synthetic distinct retry", classId: classes.promoted.id,
  }))));
  const applicationId = String(created.id);
  for (const status of ["application", "review", "accepted"]) {
    await data(await (status === "accepted" ? approver : registrar).post(admissions, operation({ action: "transition", applicationId, status })));
  }
  const attempt = { action: "convert", applicationId, admissionNo: "TEST-DISTINCT-RACE" };
  const responses = await Promise.all([approver.post(admissions, operation(attempt)), other.post(admissions, operation(attempt))]);
  expect(responses.map(response => response.status()).sort()).toEqual([200, 409]);
  const students = await data(await approver.get("/api/v1/students", { params: { admissionNo: attempt.admissionNo } }));
  expect(students).toHaveLength(1);
  if (!Array.isArray(students)) throw new Error("Expected roster rows");
  const studentId = String(record(students[0]).id);
  expect(await data(await approver.get("/api/v1/enrollments", { params: { studentId } }))).toHaveLength(1);
});

test("FR-STU-005 pagination keeps matching applications distinct and does not expose a foreign cursor", async () => {
  const approver = await api("approver");
  const foreign = await api("other-campus");
  const result = await data(await foreign.get(admissions, { params: { q: "Synthetic paging" } }));
  expect(result).toHaveLength(100);
  if (!Array.isArray(result)) throw new Error("Expected page rows");
  const cursor = String(record(result.at(-1)).id);
  const next = await data(await foreign.get(admissions, { params: { q: "Synthetic paging", after: cursor } }));
  expect(next).toHaveLength(1);
  if (!Array.isArray(next)) throw new Error("Expected page rows");
  expect(result.map(item => record(item).id)).not.toContain(record(next[0]).id);
  await expectDenied(await approver.get(admissions, { params: { q: "Synthetic paging", after: cursor } }), 404);
});

test("FR-STU-006 after the boundary, stale approvals cannot alter committed enrollment history", async () => {
  const actor = await api("other-campus");
  const body = { action: "preview", sourceYearId: postBoundary.sourceYear, targetYearId: advance.sourceYear,
    mappings: [{ fromClassId: postBoundary.sourceClass, toClassId: advance.sourceClass }], exceptions: [] };
  const changedCalendar = record(await data(await actor.post(promotions, { data: body })));
  const historyPath = "/api/v1/enrollments";
  const historyQuery = { params: { studentId: postBoundary.student } };
  const originalHistory = await data(await actor.get(historyPath, historyQuery));
  const maintenanceUrl = process.env.ADMISSIONS_TEST_MAINTENANCE_URL;
  if (!maintenanceUrl) throw new Error("Isolated maintenance fixture required.");
  const connection = new Client({ connectionString: maintenanceUrl });
  await connection.connect();
  try {
    // The class catalog now rejects date edits while a pending rollover exists.
    await expect(connection.query("update school_admin.academic_years set ends_on = ends_on - 1 where id = $1", [postBoundary.sourceYear]))
      .rejects.toMatchObject({ code: "23514" });
    expect(await data(await actor.get(historyPath, historyQuery))).toEqual(originalHistory);

    // Independently simulate a stale stored snapshot using the isolated test-only
    // maintenance connection. Do not disable the new calendar integrity trigger.
    await connection.query("update school_admin.promotion_jobs set source_ends_on = source_ends_on - 1 where id = $1", [changedCalendar.previewId]);
    await expectDenied(await actor.post(promotions, operation({
      action: "approve", previewId: changedCalendar.previewId, enrollmentIds: [postBoundary.enrollment],
    })), 409);
    expect(await data(await actor.get(historyPath, historyQuery))).toEqual(originalHistory);
    // A legacy preview without any snapshot must also fail closed.
    await connection.query(`update school_admin.promotion_jobs set source_starts_on = null, source_ends_on = null,
      target_starts_on = null, target_ends_on = null where id = $1`, [changedCalendar.previewId]);
    await expectDenied(await actor.post(promotions, operation({
      action: "approve", previewId: changedCalendar.previewId, enrollmentIds: [postBoundary.enrollment],
    })), 409);
    expect(await data(await actor.get(historyPath, historyQuery))).toEqual(originalHistory);
  } finally {
    await connection.end();
  }
  const first = record(await data(await actor.post(promotions, { data: body })));
  const stale = record(await data(await actor.post(promotions, { data: body })));
  expect(first.canApplyNow).toBe(true);
  const command = operation({ action: "approve", previewId: first.previewId, enrollmentIds: [postBoundary.enrollment] });
  const approved = await data(await actor.post(promotions, command));
  expect(approved).toMatchObject({ applied: 1 });
  expect(await data(await actor.post(promotions, command))).toEqual(approved);
  await expectDenied(await actor.post(promotions, operation({ ...command.data, previewId: stale.previewId })), 409);
  const readHistory = async () => data(await actor.get("/api/v1/enrollments", { params: { studentId: postBoundary.student } }));
  const before = await readHistory();
  expect(before).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: postBoundary.enrollment, yearId: postBoundary.sourceYear }),
    expect.objectContaining({ yearId: advance.sourceYear, classId: advance.sourceClass }),
  ]));
  expect(before).toHaveLength(2);
  await data(await actor.post(`/api/v1/students/${postBoundary.student}`, operation({ action: "withdraw", effectiveDate: schoolToday(), reason: "Synthetic after rollover" })));
  expect(await readHistory()).toHaveLength(2);
  expect(await data(await actor.get(`/api/v1/students/${postBoundary.student}`))).toMatchObject({ status: "withdrawn" });
});

test("FR-STU-005 mutations and reads fail closed for expired, unauthorized and foreign Origin requests", async () => {
  await expectDenied(await (await api("expired")).get(admissions), 401);
  await expectDenied(await (await api("cashier")).get(admissions), 403);
  const registrar = await api("registrar");
  const request = operation({ action: "create", name: "Synthetic forbidden Origin", classId: classes.promoted.id });
  await expectDenied(await registrar.post(admissions, { ...request, headers: { ...request.headers, Origin: "https://untrusted.example" } }), 403);
  expect(await data(await registrar.get(admissions, { params: { q: "Synthetic forbidden Origin" } }))).toEqual([]);
});

