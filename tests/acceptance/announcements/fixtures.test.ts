import { expect, test } from "vitest";
import { api, data } from "../admissions-promotion/api-fixtures";
import { campuses, chunkBytes, maxNoticeBytes } from "./fixtures";

test("notice actors use verified scopes across both synthetic schools and campuses", async () => {
  const registrar = await api("registrar");
  const approver = await api("approver");
  const otherCampus = await api("other-campus");
  const otherSchool = await api("other-school");
  for (const [actor, scope, role] of [
    [registrar, campuses.a1, "registrar"], [approver, campuses.a1, "approver"],
    [otherCampus, campuses.a2, "approver"], [otherSchool, campuses.b1, "approver"],
  ] as const) {
    expect(await data(await actor.get("/api/v1/auth/session"))).toMatchObject({ ...scope, role });
  }
  expect(maxNoticeBytes / chunkBytes).toBe(6);
});
