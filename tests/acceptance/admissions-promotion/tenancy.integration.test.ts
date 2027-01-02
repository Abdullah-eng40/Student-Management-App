import { expect, test } from "vitest";
import { api, data, expectDenied, record } from "./api-fixtures";
import { applications, campuses, existingDuplicate, foreignStudents, origin } from "./fixtures";

const session = "/api/v1/auth/session";
const memberships = "/api/v1/memberships";

test("session scope comes from the database and denies foreign campus and school selection", async () => {
  const registrar = await api("registrar");
  const anonymous = await api();
  await expectDenied(await anonymous.get(session), 401);
  await expectDenied(await (await api("expired")).get(session), 401);
  expect(await data(await registrar.get(session, {
    params: { schoolId: campuses.b1.schoolId, campusId: campuses.a2.campusId, role: "owner" },
  }))).toMatchObject({ ...campuses.a1, role: "registrar", scopes: [expect.objectContaining(campuses.a1)] });
  await expectDenied(await registrar.post(session, { data: campuses.a2 }), 404);
  await expectDenied(await registrar.post(session, { data: campuses.b1 }), 404);
  await expectDenied(await registrar.get(memberships), 403);
});

test("an authorized switch rotates the existing session and logout revokes it", async () => {
  const owner = await api("owner");
  const oldClient = await api("owner");
  const switched = await data(await owner.post(session, { data: campuses.a2 }));
  expect(switched).toMatchObject({ ...campuses.a2, role: "owner" });
  await expectDenied(await oldClient.get(session), 401);
  await expectDenied(await owner.get(`/api/v1/students/${existingDuplicate.studentId}`), 404);
  await expectDenied(await owner.post("/api/v1/auth/logout", { headers: { Origin: "https://untrusted.example" } }), 403);
  expect(await data(await owner.get(session))).toMatchObject(campuses.a2);
  const beforeLogout = await owner.storageState();
  const response = await owner.post("/api/v1/auth/logout");
  expect(response.ok()).toBe(true);
  const cookie = beforeLogout.cookies.map(({ name, value }) => `${name}=${value}`).join("; ");
  await expectDenied(await owner.get(session, { headers: { Cookie: cookie } }), 401);
});

test("a scoped owner can revoke a cashier without exposing other campuses or allowing escalation", async () => {
  const owner = await api("owner-admin");
  const cashier = await api("cashier-revocation");
  const foreign = await api("other-school");
  const otherCampusActor = record(await data(await (await api("other-campus")).get(session)));
  const own = record(await data(await cashier.get(session)));
  const outside = record(await data(await foreign.get(session)));
  expect(own.role).toBe("cashier");
  expect(await data(await cashier.get(`/api/v1/students/${existingDuplicate.studentId}`))).toMatchObject({ id: existingDuplicate.studentId });
  await expectDenied(await cashier.get(`/api/v1/students/${foreignStudents.otherCampus}`), 404);
  await expectDenied(await cashier.get(`/api/v1/students/${foreignStudents.otherSchool}`), 404);
  expect(await data(await foreign.get(`/api/v1/students/${foreignStudents.otherSchool}`))).toMatchObject({ id: foreignStudents.otherSchool });
  await expectDenied(await cashier.get("/api/v1/admissions", { params: { id: applications.accepted.id } }), 403);
  await expectDenied(await cashier.get(memberships), 403);
  const command = { action: "update", membershipId: own.memberId, role: "registrar", status: "revoked" };
  await expectDenied(await cashier.post(memberships, { data: command }), 403);
  await expectDenied(await owner.post(memberships, { data: { ...command, membershipId: otherCampusActor.memberId } }), 404);
  await expectDenied(await owner.post(memberships, { data: { ...command, membershipId: outside.memberId } }), 404);
  await expectDenied(await owner.post(memberships, { data: { ...command, role: "owner" } }), 400);
  await expectDenied(await owner.post(memberships, { data: command, headers: { Origin: "https://untrusted.example" } }), 403);
  expect(await data(await owner.post(memberships, { data: command }))).toMatchObject({ id: own.memberId, status: "revoked" });
  await expectDenied(await cashier.get(session), 401);
  await expectDenied(await cashier.get(`/api/v1/students/${existingDuplicate.studentId}`), 401);
  expect(await data(await foreign.get(session))).toMatchObject(campuses.b1);
});

test("admissions is closed by default for an entitled role in an unreleased school", async () => {
  const gated = await api("gated");
  expect(await data(await gated.get(session))).toMatchObject({ role: "approver", admissionsEnabled: false });
  await expectDenied(await gated.get("/api/v1/admissions", { headers: { Origin: origin } }), 404);
});

test("campus administration is school scoped and protected from unsafe archival", async () => {
  const owner = await api("owner-admin");
  const registrar = await api("registrar");
  const foreign = await api("other-school");
  const route = "/api/v1/campuses";
  expect(await data(await registrar.get(route))).toEqual([expect.objectContaining({ id: campuses.a1.campusId, isDefault: true })]);
  await expectDenied(await registrar.post(route, { data: { action: "create", code: "LAB", name: "Test Lab" } }), 403);
  await expectDenied(await owner.post(route, { data: { action: "archive", id: campuses.b1.campusId } }), 404);
  await expectDenied(await owner.post(route, { data: { action: "archive", id: campuses.a1.campusId } }), 409);
  await expectDenied(await owner.post(route, { data: { action: "archive", id: campuses.a2.campusId } }), 409);
  const draft = record(await data(await owner.post(route, { data: { action: "create", code: "LAB", name: "Test Lab" } })));
  expect(draft).toMatchObject({ id: expect.any(String), name: "Test Lab", active: true, isDefault: false });
  await expectDenied(await owner.post(route, { data: { action: "create", code: "lab", name: "Duplicate Lab" } }), 409);
  expect(await data(await owner.post(route, { data: { action: "archive", id: draft.id } }))).toMatchObject({ id: draft.id, active: false });
  expect(await data(await foreign.get(route))).toEqual([expect.objectContaining({ id: campuses.b1.campusId })]);
});

test("school profile writes are owner scoped and cannot change admissions entitlements", async () => {
  const owner = await api("owner-admin");
  const registrar = await api("registrar");
  const foreign = await api("other-school");
  const gated = await api("gated");
  const route = "/api/v1/schools";
  const profile = {
    name: "Test School A", legalName: "Synthetic School A", contact: "owner@example.test",
    currency: "PKR", timezone: "Asia/Karachi", locale: "en",
  };
  await expectDenied(await registrar.patch(route, { data: profile }), 403);
  await expectDenied(await owner.patch(route, { data: profile, headers: { Origin: "https://untrusted.example" } }), 403);
  await expectDenied(await owner.patch(route, { data: { ...profile, id: campuses.b1.schoolId } }), 400);
  await expectDenied(await owner.patch(route, { data: { ...profile, admissionsEnabled: true } }), 400);
  expect(await data(await owner.patch(route, { data: profile }))).toMatchObject({ ...profile, id: campuses.a1.schoolId });
  expect(await data(await registrar.get(route))).toMatchObject({ ...profile, id: campuses.a1.schoolId });
  expect(await data(await foreign.get(route))).toMatchObject({ id: campuses.b1.schoolId, name: "Test School B", contact: null });
  expect(await data(await gated.get(session))).toMatchObject({ admissionsEnabled: false });
});

test("a scoped owner can provision an existing Auth identity as pending without overwriting it", async () => {
  const owner = await api("owner-admin");
  const approver = await api("approver");
  const newIdentity = { action: "provision", authUserId: "80000000-0000-4000-8000-000000000001", role: "cashier", label: "Synthetic Cashier" };
  await expectDenied(await approver.post(memberships, { data: newIdentity }), 403);
  const membershipList = await data(await owner.get(memberships));
  await expectDenied(await owner.post(memberships, { data: { ...newIdentity, authUserId: "80000000-0000-4000-8000-000000000002" } }), 404);
  await expectDenied(await owner.post(memberships, { data: { ...newIdentity, authUserId: "80000000-0000-4000-8000-000000000003" } }), 404);
  await expectDenied(await owner.post(memberships, { data: { ...newIdentity, authUserId: "80000000-0000-4000-8000-000000000004" } }), 503);
  expect(await data(await owner.get(memberships))).toEqual(membershipList);
  const created = record(await data(await owner.post(memberships, { data: newIdentity })));
  expect(created).toMatchObject({ id: expect.any(String), role: "cashier", status: "pending" });
  expect(await data(await owner.post(memberships, { data: { ...newIdentity, role: "registrar" } }))).toEqual(created);
  await expectDenied(await owner.post(memberships, { data: { ...newIdentity, role: "owner" } }), 400);
});

test("campus overview aggregates only explicitly authorized owner scopes", async () => {
  const owner = await api("owner-admin");
  const registrar = await api("registrar");
  const foreign = await api("other-school");
  const multi = await api("owner-overview");
  const route = "/api/v1/campuses/overview";
  await expectDenied(await (await api()).get(route), 401);
  await expectDenied(await registrar.get(route), 403);
  await expectDenied(await foreign.get(route), 403);
  const single = record(await data(await owner.get(route)));
  expect(single).toMatchObject({ schoolId: campuses.a1.schoolId, admissionsEnabled: true });
  expect(single.campuses).toEqual([expect.objectContaining({
    id: campuses.a1.campusId, activeStudents: expect.any(Number), activeMembers: expect.any(Number),
  })]);
  const overview = record(await data(await multi.get(route, { params: { schoolId: campuses.b1.schoolId } })));
  expect(overview.schoolId).toBe(campuses.a1.schoolId);
  expect(overview.campuses).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: campuses.a1.campusId }),
    expect.objectContaining({ id: campuses.a2.campusId }),
  ]));
  expect(overview.campuses).toHaveLength(2);
});