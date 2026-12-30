import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { api, data, expectDenied } from "./api-fixtures";

// This record and the withdrawal insert failure exist only in the disposable seed.
const studentId = "40000000-0000-4000-8000-000000000009";
const failedReason = "Synthetic withdrawal insert failure";

test("withdrawal verifies scope and origin, rolls back partial writes, and replays once", async () => {
  const approver = await api("approver");
  const registrar = await api("registrar");
  const northCampus = await api("other-campus");
  const otherSchool = await api("other-school");
  const path = `/api/v1/students/${studentId}`;
  const historyPath = `/api/v1/enrollments?studentId=${studentId}`;
  const history = await data(await approver.get(historyPath));
  expect(history).toHaveLength(1);
  const request = {
    data: {
      action: "withdraw",
      effectiveDate: new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: "Asia/Karachi" }).format(new Date()),
      reason: failedReason,
    },
    headers: { "Idempotency-Key": randomUUID() },
  };

  await expectDenied(await registrar.post(path, request), 403);
  await expectDenied(await northCampus.post(path, request), 404);
  await expectDenied(await otherSchool.post(path, request), 404);
  await expectDenied(await approver.post(path, { ...request, headers: { ...request.headers, Origin: "https://untrusted.example" } }), 403);

  await expectDenied(await approver.post(path, request), 503);
  expect(await data(await approver.get(path))).toMatchObject({ status: "active" });
  expect(await data(await approver.get(historyPath))).toEqual(history);

  const corrected = { ...request, data: { ...request.data, reason: "Synthetic completed withdrawal" } };
  const withdrawal = await data(await approver.post(path, corrected));
  expect(withdrawal).toMatchObject({ id: studentId, status: "withdrawn", eventId: expect.any(String) });
  expect(await data(await approver.post(path, corrected))).toEqual(withdrawal);
  await expectDenied(await approver.post(path, { ...corrected, data: { ...corrected.data, reason: "Changed replay" } }), 409);
  expect(await data(await approver.get(historyPath))).toEqual(history);
});
