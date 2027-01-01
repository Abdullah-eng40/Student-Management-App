import { expect, test } from "vitest";
import { api, data, expectDenied, record } from "../admissions-promotion/api-fixtures";
import { announcements, campusDraft, mutation, noticeLogs } from "./fixtures";

test("FR-COM-004 scopes publication events and keeps private contact data out of the retained export", async () => {
  const registrar = await api("registrar");
  const approver = await api("approver");
  const otherCampus = await api("other-campus");
  const otherSchool = await api("other-school");
  const session = async (client: typeof registrar) => record(await data(await client.get("/api/v1/auth/session")));
  const [registrarSession, campusSession, schoolSession] = await Promise.all([
    session(registrar), session(otherCampus), session(otherSchool),
  ]);
  const draft = record(await data(await registrar.post(announcements, mutation(campusDraft("Synthetic publication scope")))));
  const id = String(draft.id);
  const publish = mutation({ action: "publish", noticeId: id, version: draft.version });

  await expectDenied(await registrar.post(announcements, publish), 403);
  await expectDenied(await otherCampus.post(announcements, publish), 404);
  expect(await data(await approver.get(announcements, { params: { id } }))).toMatchObject({ status: "draft" });
  const result = await data(await approver.post(announcements, publish));
  expect(result).toMatchObject({ status: "published" });
  expect(await data(await approver.post(announcements, publish))).toEqual(result);

  const eventsQuery = { params: { view: "events", noticeId: id } };
  const events = await data(await approver.get(noticeLogs, eventsQuery));
  expect(events).toEqual(expect.arrayContaining([expect.objectContaining({ recipientId: registrarSession.memberId })]));
  expect(events).not.toEqual(expect.arrayContaining([expect.objectContaining({ recipientId: campusSession.memberId })]));
  expect(events).not.toEqual(expect.arrayContaining([expect.objectContaining({ recipientId: schoolSession.memberId })]));
  if (!Array.isArray(events)) throw new Error("Expected scoped publication events.");
  const recipients = events.map((event) => record(event).recipientId);
  expect(new Set(recipients).size).toBe(recipients.length);
  await expectDenied(await otherSchool.get(noticeLogs, eventsQuery), 404);

  const exportQuery = { params: { view: "export", noticeId: id } };
  await expectDenied(await registrar.get(noticeLogs, exportQuery), 403);
  await expectDenied(await otherCampus.get(noticeLogs, exportQuery), 404);
  const exported = await approver.get(noticeLogs, exportQuery);
  expect(exported.headers()["cache-control"]).toBe("private, no-store");
  const entries = await data(exported);
  expect(entries).toEqual(expect.arrayContaining([expect.objectContaining({
    noticeId: id, action: "published", occurredAt: expect.any(String),
  })]));
  if (!Array.isArray(entries)) throw new Error("Expected retained log rows.");
  for (const entry of entries) {
    const row = record(entry);
    expect(row).not.toHaveProperty("recipientId");
    expect(row).not.toHaveProperty("email");
    expect(row).not.toHaveProperty("phone");
    expect(row).not.toHaveProperty("recipientName");
    expect(row).not.toHaveProperty("contact");
  }
});
