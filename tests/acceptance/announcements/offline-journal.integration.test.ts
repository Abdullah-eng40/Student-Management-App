import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { expect,it } from "vitest";
import { api,data,record } from "../admissions-promotion/api-fixtures";
import { campuses } from "./fixtures";
it("returns scoped tombstones and rebases a cursor after retained history is pruned",async()=>{
  const owner=await api("owner");
  const otherCampus=await api("other-campus");
  const deviceId=randomUUID();
  await data(await otherCampus.post("/api/v1/sync/status",{data:{deviceId,personal:true}}));
  const title="Synthetic school journal";
  const draft=record(await data(await owner.post("/api/v1/announcements",{data:{action:"create",title,
    description:"Synthetic journal notice",audience:{type:"school"},expiresAt:new Date(Date.now()+3_600_000).toISOString()},
    headers:{"Idempotency-Key":randomUUID()}})));
  await data(await owner.post("/api/v1/announcements",{data:{action:"publish",noticeId:draft.id,version:draft.version},headers:{"Idempotency-Key":randomUUID()}}));
  const pull="/api/v1/sync/pull?deviceId="+deviceId;
  const before=record(await data(await otherCampus.get(pull)));
  expect(before.changes).toEqual(expect.arrayContaining([expect.objectContaining({entityId:draft.id,notice:expect.objectContaining({title})})]));
  await data(await owner.post("/api/v1/announcements",{data:{action:"withdraw",noticeId:draft.id},headers:{"Idempotency-Key":randomUUID()}}));
  const after=record(await data(await otherCampus.get(pull+"&cursor="+before.cursor)));
  expect(after.changes).toEqual(expect.arrayContaining([expect.objectContaining({entityId:draft.id,notice:null})]));
  const conn=process.env.ADMISSIONS_TEST_MAINTENANCE_URL;
  if(!conn)throw new Error("Isolated database fixture required.");
  const db=new Client({connectionString:conn});await db.connect();
  try{
    await db.query("begin");
    await db.query("update school_admin.school_change_counters set retained_through=cursor where school_id=$1",[campuses.a1.schoolId]);
    await db.query("delete from school_admin.sync_changes where school_id=$1",[campuses.a1.schoolId]);
    await db.query("commit");
  }finally{await db.end();}
  const rebased=record(await data(await otherCampus.get(pull+"&cursor="+before.cursor)));
  expect(rebased.reset).toBe(true);
  expect(JSON.stringify(rebased.changes)).not.toContain(title);
});
