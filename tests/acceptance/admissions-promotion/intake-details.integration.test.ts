import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { api, data, expectDenied, record } from "./api-fixtures";
import { classes, historicalTransfer } from "./fixtures";

const endpoint = "/api/v1/admissions";
const operation = (payload: object) => ({ data: payload, headers: { "Idempotency-Key": randomUUID() } });

test("school fields apply to its intake and owners can only be reassigned within the campus", async () => {
  const registrar = await api("registrar");
  const approver = await api("approver");
  const otherCampus = await api("other-campus");
  const foreign = await api("other-school");
  const field = { id: randomUUID(), label: "Previous school" };
  const config = operation({ action: "configure_fields", fields: [field] });
  await expectDenied(await registrar.post(endpoint, config), 403);
  await expectDenied(await otherCampus.post(endpoint, config), 403);
  await data(await approver.post(endpoint, config));

  try {
    expect(await data(await otherCampus.get(endpoint, { params: { view: "settings" } }))).toMatchObject({ fields: [field] });
    expect(await data(await foreign.get(endpoint, { params: { view: "settings" } }))).toMatchObject({ fields: [] });
    const settings = record(await data(await registrar.get(endpoint, { params: { view: "settings" } })));
    expect(settings.owners).toEqual(expect.arrayContaining([expect.objectContaining({ label: "Test Registrar" })]));
    const otherSettings = record(await data(await otherCampus.get(endpoint, { params: { view: "settings" } })));
    expect(otherSettings.owners).toEqual([
      expect.objectContaining({ label: "Test Other Campus" }),
      expect.objectContaining({ label: "Test Overview Owner" }),
      expect.objectContaining({ label: "Test Scope Owner" }),
    ]);
    const owners = Array.isArray(settings.owners) ? settings.owners.map(record) : [];
    const outside = Array.isArray(otherSettings.owners) ? record(otherSettings.owners[0]).id : null;
    const nextOwner = owners.find((owner) => owner.label === "Test Approver")?.id;
    const input = { action: "create", name: historicalTransfer.name, classId: classes.promoted.id };
    const app = record(await data(await registrar.post(endpoint, operation(input))));
    const id = String(app.id);
    const submit = operation({ action: "transition", applicationId: id, status: "application" });
    await expectDenied(await registrar.post(endpoint, submit), 409);
    await data(await registrar.post(endpoint, operation({ action: "update_fields", applicationId: id, fields: { [field.id]: "Test Primary" } })));
    await data(await registrar.post(endpoint, submit));

    await expectDenied(await registrar.post(endpoint, operation({ action: "assign_owner", applicationId: id, ownerId: nextOwner })), 403);
    await expectDenied(await approver.post(endpoint, operation({ action: "assign_owner", applicationId: id, ownerId: outside })), 404);
    await data(await approver.post(endpoint, operation({ action: "assign_owner", applicationId: id, ownerId: nextOwner })));
    expect(await data(await registrar.get(endpoint, { params: { id } }))).toMatchObject({
      fields: { [field.id]: "Test Primary" }, ownerId: nextOwner,
      possibleMatches: [{ kind: "student", id: historicalTransfer.studentId }],
      status: "application",
    });
  } finally {
    await data(await approver.post(endpoint, operation({ action: "configure_fields", fields: [] })));
  }
});
