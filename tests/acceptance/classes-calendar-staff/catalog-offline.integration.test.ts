import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { api, data, expectDenied, record } from "../admissions-promotion/api-fixtures";
import { classDate, classes, years } from "./fixtures";

test("catalog projection is metadata only and never leaves the approved device’s campus scope", async () => {
  const actor = await api("registrar");
  const foreignCampus = await api("other-campus");
  const foreignSchool = await api("other-school");
  const deviceId = randomUUID();
  await data(await actor.post("/api/v1/sync/status", { data: { deviceId, personal: true } }));
  const query = "/api/v1/sync/pull?projection=catalog&deviceId=" + deviceId + "&date=" + classDate;
  const response = await actor.get(query);
  const projection = record(record(await data(response)).catalog);
  expect(projection).toMatchObject({ date: classDate, timezone: "Asia/Karachi", classes: expect.arrayContaining([
    { id: classes.promoted.id, name: classes.promoted.label, year: years.target.label },
  ])});
  expect(Object.keys(projection).sort()).toEqual(["classes", "date", "override", "savedAt", "timezone", "working"]);
  if (!Array.isArray(projection.classes)) throw new Error("Expected class metadata rows.");
  for (const grade of projection.classes) {
    expect(Object.keys(record(grade)).sort()).toEqual(["id", "name", "year"]);
  }
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  await expectDenied(await foreignCampus.get(query), 404);
  await expectDenied(await foreignSchool.get(query), 404);
  await data(await actor.post("/api/v1/devices/revoke", { data: { deviceId } }));
  await expectDenied(await actor.get(query), 403);
});
