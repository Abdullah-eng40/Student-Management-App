import { randomUUID } from "node:crypto";
import { expect,it } from "vitest";
import { api,data,expectDenied,record } from "../admissions-promotion/api-fixtures";
it("replays an offline notice draft once, blocks changed payloads and waits for prerequisites",async()=>{
  const actor=await api("approver");
  const other=await api("other-campus");
  const deviceId=randomUUID();
  await data(await actor.post("/api/v1/sync/status",{data:{deviceId,personal:true}}));
  const first={mutationId:randomUUID(),entityId:randomUUID(),operation:"notice.createDraft",baseVersion:0,sequence:1,prerequisites:[],
    payload:{title:"Synthetic queued draft",description:"Synthetic text",expiresAt:new Date(Date.now()+3_600_000).toISOString()}};
  const body={deviceId,mutations:[first]};
  const push=(value:object)=>actor.post("/api/v1/sync/push",{data:value});
  await expectDenied(await other.post("/api/v1/sync/push",{data:body}),404);
  const second={...first,mutationId:randomUUID(),entityId:randomUUID(),sequence:2,prerequisites:[first.mutationId]};
  const blocked=await data(await push({deviceId,mutations:[second]}));
  expect(blocked).toMatchObject([{mutationId:second.mutationId,state:"blocked"}]);
  const [a,b]=await Promise.all([push(body),push(body)]);
  const result=await data(a);
  expect(await data(b)).toEqual(result);
  expect(result).toMatchObject([{mutationId:first.mutationId,state:"acknowledged",outcome:{noticeId:expect.any(String)}}]);
  expect(await data(await push({deviceId,mutations:[{...first,payload:{...first.payload,title:"Changed payload"}}]}))).toMatchObject([{state:"conflict"}]);
  expect(await data(await push({deviceId,mutations:[second]}))).toMatchObject([{state:"acknowledged"}]);
  await expectDenied(await push({deviceId,mutations:[{...first,operation:"notice.publish"}]}),400);
  const rows=await data(await actor.get("/api/v1/announcements?q=Synthetic%20queued%20draft"));
  expect(Array.isArray(rows)?rows.filter(row=>record(row).title==="Synthetic queued draft"):[]).toHaveLength(2);
  await data(await actor.post("/api/v1/devices/revoke",{data:{deviceId}}));
  await expectDenied(await push(body),403);
});
