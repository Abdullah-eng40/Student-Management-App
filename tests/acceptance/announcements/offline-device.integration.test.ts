import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { api, data, expectDenied, record } from "../admissions-promotion/api-fixtures";
describe("trusted offline device API", () => {
  it("requires authorization, partitions devices and enforces revocation", async () => {
    const id = randomUUID();
    const anonymous = await api();
    const actor = await api("approver");
    const other = await api("other-school");
    const campus = await api("other-campus");
    const endpoint = "/api/v1/sync/status";
    await expectDenied(await anonymous.post(endpoint, {data:{deviceId:id,personal:true}}),401);
    await expectDenied(await actor.post(endpoint, {data:{deviceId:id,personal:false}}),400);
    const device = record(await data(await actor.post(endpoint, {data:{deviceId:id,personal:true}})));
    expect(record(device.scope).deviceId).toBe(id);
    expect(record(device.lease).expiresAt).toBeGreaterThan(Date.now());
    await expectDenied(await other.get(endpoint+"?deviceId="+id),404);
    await expectDenied(await campus.get(endpoint+"?deviceId="+id),404);
    await expectDenied(await other.post("/api/v1/devices/revoke",{data:{deviceId:id}}),404);
    const pull = record(await data(await actor.get("/api/v1/sync/pull?deviceId="+id)));
    expect(pull).toHaveProperty("changes");
    await data(await actor.post("/api/v1/devices/revoke",{data:{deviceId:id}}));
    await expectDenied(await actor.get(endpoint+"?deviceId="+id),403);
    await expectDenied(await actor.get("/api/v1/sync/pull?deviceId="+id),403);
    await expectDenied(await actor.post(endpoint,{data:{deviceId:id,personal:true}}),409);
  });
});
