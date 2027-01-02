import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { api, data, expectDenied, record } from "../admissions-promotion/api-fixtures";

const intakeRosterClass = "30000000-0000-4000-8000-000000000006";

test("a trusted device pulls only the selected current campus class and loses access when revoked", async () => {
  const registrar = await api("registrar");
  const otherCampus = await api("other-campus");
  const otherSchool = await api("other-school");
  const cashier = await api("cashier");
  const anonymous = await api();
  const deviceId = randomUUID();
  const route = "/api/v1/sync/pull";
  const request = { params: { projection: "roster", deviceId, classId: intakeRosterClass } };
  await expectDenied(await anonymous.get(route, request), 401);
  await expectDenied(await registrar.get(route, request), 404);
  await data(await registrar.post("/api/v1/sync/status", { data: { deviceId, personal: true } }));
  const response = await registrar.get(route, request);
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  const roster = record(record(await data(response)).roster);
  expect(roster.classId).toBe(intakeRosterClass);
  expect(roster.students).toEqual([
    { id: "40000000-0000-4000-8000-000000000009", name: "Test Withdrawal Verification", admissionNo: "TEST-WITHDRAW-ROLLBACK" },
  ]);
  for (const actor of [otherCampus, otherSchool]) {
    await expectDenied(await actor.get(route, request), 404);
    const foreignDevice = randomUUID();
    await data(await actor.post("/api/v1/sync/status", { data: { deviceId: foreignDevice, personal: true } }));
    await expectDenied(await actor.get(route, { params: { ...request.params, deviceId: foreignDevice } }), 404);
  }
  const cashierDevice = randomUUID();
  await data(await cashier.post("/api/v1/sync/status", { data: { deviceId: cashierDevice, personal: true } }));
  await expectDenied(await cashier.get(route, { params: { ...request.params, deviceId: cashierDevice } }), 403);
  await data(await registrar.post("/api/v1/devices/revoke", { data: { deviceId } }));
  await expectDenied(await registrar.get(route, request), 403);
});
