import { randomUUID } from "node:crypto";
import type { APIRequestContext } from "@playwright/test";
import { expect, test } from "vitest";
import { api, data, expectDenied, record } from "./api-fixtures";
import { applications, type TestActor } from "./fixtures";

const endpoint = "/api/v1/admissions";
type Application = (typeof applications)[keyof typeof applications];

function convert(client: APIRequestContext, application: Application, key = randomUUID()) {
  return client.post(endpoint, {
    headers: { "Idempotency-Key": key },
    data: { action: "convert", applicationId: application.id, admissionNo: application.admissionNo },
  });
}

test("FR-STU-005 denies anonymous conversion", async () => {
  await expectDenied(await convert(await api(), applications.accepted), 401);
});

test.each<[TestActor, number]>([["registrar", 403], ["other-school", 404]])(
  "FR-STU-005 rejects conversion by %s",
  async (actor, status) => {
    await expectDenied(await convert(await api(actor), applications.accepted), status);
  },
);

test("FR-STU-005 denies conversion from a different campus in the same school", async () => {
  const response = await convert(await api("other-campus"), applications.accepted);
  expect([403, 404]).toContain(response.status());
  await expectDenied(response, response.status());
});

test.each(["rejected", "duplicate"] as const)(
  "FR-STU-005 rejects %s application conversion without creating an enrollment",
  async (fixture) => {
    const approver = await api("approver");
    const application = applications[fixture];
    const students = { params: { admissionNo: application.admissionNo } };
    const before = await data(await approver.get("/api/v1/students", students));
    expect(before).toHaveLength(fixture === "duplicate" ? 1 : 0);
    let existingStudentId: string | undefined;
    let existingEnrollments: unknown;
    if (fixture === "duplicate") {
      if (!Array.isArray(before) || typeof record(before[0]).id !== "string") {
        throw new Error("Missing the conflicting roster fixture.");
      }
      existingStudentId = String(record(before[0]).id);
      existingEnrollments = await data(await approver.get("/api/v1/enrollments", { params: { studentId: existingStudentId } }));
    }

    await expectDenied(await convert(approver, application), 409);

    expect(await data(await approver.get("/api/v1/students", students))).toEqual(before);
    if (existingStudentId) {
      expect(await data(await approver.get("/api/v1/enrollments", { params: { studentId: existingStudentId } })))
        .toEqual(existingEnrollments);
    }
  },
);

test("FR-STU-005 concurrent retries return one student and one enrollment", async () => {
  const firstClient = await api("approver");
  const secondClient = await api("approver");
  const application = applications.accepted;
  const filter = { params: { admissionNo: application.admissionNo } };
  expect(await data(await firstClient.get("/api/v1/students", filter))).toEqual([]);

  const key = randomUUID();
  const [first, second] = await Promise.all([
    convert(firstClient, application, key),
    convert(secondClient, application, key),
  ]);
  expect([200, 201]).toContain(first.status());
  expect([200, 201]).toContain(second.status());
  const outcome = record(await data(first, first.status()));
  expect(outcome).toMatchObject({ studentId: expect.any(String), enrollmentId: expect.any(String) });
  expect(await data(second, second.status())).toMatchObject({ studentId: outcome.studentId, enrollmentId: outcome.enrollmentId });

  const students = await data(await firstClient.get("/api/v1/students", filter));
  expect(students).toEqual([expect.objectContaining({ id: outcome.studentId, admissionNo: application.admissionNo })]);
  expect(typeof outcome.studentId).toBe("string");
  const enrollments = await data(await firstClient.get("/api/v1/enrollments", {
    params: { studentId: String(outcome.studentId) },
  }));
  expect(enrollments).toEqual([expect.objectContaining({ id: outcome.enrollmentId, studentId: outcome.studentId })]);
});
