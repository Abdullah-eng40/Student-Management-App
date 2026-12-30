import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { api, data, expectDenied, record } from "./api-fixtures";
import { classes } from "./fixtures";

const route = "/api/v1/admissions";

test("registrar records intake and an approver makes the decision with scoped history", async () => {
  const registrar = await api("registrar");
  const approver = await api("approver");
  const foreign = await api("other-school");
  const create = { action: "create", name: "Test Intake Workflow", source: "Office enquiry", classId: classes.promoted.id };
  const key = randomUUID();
  const request = { data: create, headers: { "Idempotency-Key": key } };
  const created = record(await data(await registrar.post(route, request)));
  expect(created).toMatchObject({ id: expect.any(String), status: "enquiry" });
  expect(await data(await registrar.post(route, request))).toEqual(created);
  const id = String(created.id);
  const update = (status: string) => ({
    data: { action: "transition", applicationId: id, status },
    headers: { "Idempotency-Key": randomUUID() },
  });

  await expectDenied(await registrar.post(route, update("review")), 409);
  await data(await registrar.post(route, update("application")));
  await data(await registrar.post(route, update("documents_requested")));
  await data(await registrar.post(route, update("documents_received")));
  await data(await registrar.post(route, update("review")));
  await expectDenied(await registrar.post(route, update("accepted")), 403);
  await expectDenied(await foreign.post(route, update("accepted")), 404);
  const decision = update("accepted");
  expect(await data(await approver.post(route, decision))).toMatchObject({ status: "accepted" });
  expect(await data(await approver.post(route, decision))).toMatchObject({ status: "accepted" });

  await expectDenied(await foreign.get(route, { params: { id } }), 404);
  const detail = record(await data(await registrar.get(route, { params: { id } })));
  expect(detail).toMatchObject({ name: create.name, source: create.source, status: "accepted" });
  expect(detail.history).toMatchObject(
    ["enquiry", "application", "documents_requested", "documents_received", "review", "accepted"].map((status) => ({ status })),
  );
  const matches = await data(await registrar.get(route, { params: { q: "office enquiry", status: "accepted" } }));
  expect(matches).toEqual([expect.objectContaining({ id, status: "accepted" })]);
});
