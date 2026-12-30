import { randomUUID } from "node:crypto";
import type { APIRequestContext } from "@playwright/test";
import { expect, test } from "vitest";
import { api, data, expectDenied, record } from "./api-fixtures";
import { classes, cohort, years } from "./fixtures";

const endpoint = "/api/v1/promotions";

function preview(client: APIRequestContext) {
  return client.post(endpoint, {
    data: {
      action: "preview",
      sourceYearId: years.source.id,
      targetYearId: years.target.id,
      mappings: [{ fromClassId: classes.source.id, toClassId: classes.promoted.id }],
      exceptions: [
        { enrollmentId: cohort.repeat.enrollmentId, disposition: "repeat", targetClassId: classes.repeated.id },
        { enrollmentId: cohort.hold.enrollmentId, disposition: "hold" },
        { enrollmentId: cohort.graduate.enrollmentId, disposition: "graduate" },
      ],
    },
  });
}

function approve(client: APIRequestContext, previewId: string, enrollmentIds: string[]) {
  return client.post(endpoint, {
    headers: { "Idempotency-Key": randomUUID() },
    data: { action: "approve", previewId, enrollmentIds },
  });
}

async function history(client: APIRequestContext, studentId: string) {
  return data(await client.get("/api/v1/enrollments", { params: { studentId } }));
}

test("FR-STU-006 denies anonymous rollover preview", async () => {
  await expectDenied(await preview(await api()), 401);
});

test("FR-STU-006 previews a mixed cohort and advances only approved, valid enrollments", async () => {
  const registrar = await api("registrar");
  const approver = await api("approver");
  const students = Object.values(cohort);
  const original = await Promise.all(students.map(async (student) => {
    const enrollments = await history(approver, student.studentId);
    expect(enrollments).toEqual([expect.objectContaining({
      id: student.enrollmentId, yearId: years.source.id, classId: student.sourceClassId,
    })]);
    return enrollments;
  }));

  const response = record(await data(await preview(registrar)));
  const previewId = response.previewId;
  expect(typeof previewId).toBe("string");
  if (typeof previewId !== "string") throw new Error("Missing rollover preview ID.");
  expect(response.rows).toEqual(expect.arrayContaining([
    expect.objectContaining({ enrollmentId: cohort.promote.enrollmentId, disposition: "promote", targetClassId: classes.promoted.id }),
    expect.objectContaining({ enrollmentId: cohort.repeat.enrollmentId, disposition: "repeat", targetClassId: classes.repeated.id }),
    expect.objectContaining({ enrollmentId: cohort.hold.enrollmentId, disposition: "hold" }),
    expect.objectContaining({ enrollmentId: cohort.graduate.enrollmentId, disposition: "graduate" }),
    expect.objectContaining({ enrollmentId: cohort.unmapped.enrollmentId, disposition: "unmapped" }),
    expect.objectContaining({ enrollmentId: cohort.unselected.enrollmentId, disposition: "promote" }),
  ]));
  expect(response.rows).toHaveLength(students.length);

  await expectDenied(await approve(registrar, previewId, [cohort.promote.enrollmentId]), 403);
  await expectDenied(await approve(await api("other-school"), previewId, [cohort.promote.enrollmentId]), 404);
  await expectDenied(await approve(approver, previewId, [cohort.promote.enrollmentId, cohort.unmapped.enrollmentId]), 409);
  expect(await Promise.all(students.map((student) => history(approver, student.studentId)))).toEqual(original);

  const approval = await approve(approver, previewId, [
    cohort.promote.enrollmentId, cohort.repeat.enrollmentId, cohort.graduate.enrollmentId,
  ]);
  expect([200, 201, 202]).toContain(approval.status());
  await data(approval, approval.status());

  await expect.poll(async () => history(approver, cohort.promote.studentId), { timeout: 10_000 })
    .toEqual(expect.arrayContaining([expect.objectContaining({ yearId: years.target.id, classId: classes.promoted.id })]));
  for (const disposition of ["promote", "repeat"] as const) {
    const student = cohort[disposition];
    const targetClassId = disposition === "promote" ? classes.promoted.id : classes.repeated.id;
    const enrollments = await history(approver, student.studentId);
    expect(enrollments).toHaveLength(2);
    expect(enrollments).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: student.enrollmentId, yearId: years.source.id, classId: student.sourceClassId }),
      expect.objectContaining({ id: expect.any(String), yearId: years.target.id, classId: targetClassId }),
    ]));
    if (!Array.isArray(enrollments)) throw new Error("Expected enrollment history rows.");
    const target = enrollments.map(record).find((enrollment) => enrollment.yearId === years.target.id);
    expect(target?.id).not.toBe(student.enrollmentId);
  }

  const graduate = await data(await approver.get(`/api/v1/students/${cohort.graduate.studentId}`));
  expect(graduate).toMatchObject({ status: "graduated" });
  for (const student of [cohort.hold, cohort.unmapped, cohort.unselected]) {
    expect(await history(approver, student.studentId)).toEqual(original[students.indexOf(student)]);
  }
  expect(await history(approver, cohort.graduate.studentId)).toEqual([expect.objectContaining({
    id: cohort.graduate.enrollmentId, yearId: years.source.id, classId: classes.terminal.id,
  })]);
}, 20_000);
