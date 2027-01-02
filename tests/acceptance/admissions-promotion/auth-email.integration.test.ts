import { expect, test } from "vitest";
import { api, data, expectDenied, record } from "./api-fixtures";

const memberships = "/api/v1/memberships";
const invite = { action: "invite", email: "invited@example.test", label: "Synthetic Invited Staff", role: "cashier" };
const requestRecovery = "/api/v1/auth/recovery";
const changePassword = "/api/v1/auth/password";

test("owner invites a pending staff identity, no role escalation or access before verification", async () => {
  const owner = await api("owner-admin");
  const registrar = await api("registrar");
  await expectDenied(await registrar.post(memberships, { data: invite }), 403);
  await expectDenied(await owner.post(memberships, { data: { ...invite, role: "owner" } }), 400);
  const created = record(await data(await owner.post(memberships, { data: invite })));
  expect(created).toMatchObject({ id: expect.any(String), role: "cashier", status: "pending" });
  await expectDenied(await owner.post(memberships, { data: { ...invite, role: "registrar" } }), 409);
  await expectDenied(await owner.post(memberships, { data: {
    action: "update", membershipId: created.id, role: "cashier", status: "active",
  } }), 409);
  const recipient = await api();
  expect((await recipient.post(changePassword, { form: {
    locale: "en", email: invite.email, code: "123456", purpose: "invite",
    password: "synthetic-new-password", confirmation: "synthetic-new-password",
  } })).status()).toBe(303);
  const before = await recipient.post("/api/v1/auth/login", { form: { locale: "en", email: invite.email, password: "synthetic-new-password" } });
  expect(before.headers().location).toContain("login?failed=1");
  expect(await data(await owner.post(memberships, { data: {
    action: "update", membershipId: created.id, role: "cashier", status: "active",
  } }))).toMatchObject({ status: "active" });
  const after = await recipient.post("/api/v1/auth/login", { form: { locale: "en", email: invite.email, password: "synthetic-new-password" } });
  expect(after.headers().location).toContain("/en/settings");
  expect(await data(await recipient.get("/api/v1/auth/session"))).toMatchObject({ role: "cashier" });
});

test("recovery is generic and same-origin, uses one-time provider code, and revokes old app sessions", async () => {
  const client = await api();
  const recovery = await api("recovery");
  const form = { locale: "en", email: "recovery@example.test" };
  expect((await client.post(requestRecovery, { form, headers: { Origin: "https://untrusted.example" } })).status()).toBe(403);
  const known = await client.post(requestRecovery, { form });
  const unknown = await client.post(requestRecovery, { form: { ...form, email: "unknown@example.test" } });
  expect(known.status()).toBe(303);
  expect(known.headers().location).toBe(unknown.headers().location);
  const password = { ...form, code: "987654", purpose: "recovery",
    password: "synthetic-reset-password", confirmation: "synthetic-reset-password" };
  const invalid = await client.post(changePassword, { form: { ...password, code: "000000" } });
  expect(invalid.headers().location).toContain("failed=1");
  expect(await data(await recovery.get("/api/v1/auth/session"))).toMatchObject({ role: "cashier" });
  const changed = await client.post(changePassword, { form: password });
  expect(changed.status()).toBe(303);
  expect(changed.headers().location).toContain("login?reset=1");
  expect(changed.headers()["set-cookie"] ?? "").not.toContain("access_token");
  await expectDenied(await recovery.get("/api/v1/auth/session"), 401);
  const replay = await client.post(changePassword, { form: password });
  expect(replay.headers().location).toContain("failed=1");
  const old = await client.post("/api/v1/auth/login", { form: { ...form, password: "synthetic-old-password" } });
  expect(old.headers().location).toContain("failed=1");
  const next = await client.post("/api/v1/auth/login", { form: { ...form, password: password.password } });
  expect(next.headers().location).toContain("/en/settings");
});
