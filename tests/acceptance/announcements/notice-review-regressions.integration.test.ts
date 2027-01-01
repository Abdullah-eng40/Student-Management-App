import { expect, test } from "vitest";
import { api, data, expectDenied, record } from "../admissions-promotion/api-fixtures";
import { cohort } from "../admissions-promotion/fixtures";
import { fileHash, syntheticPDF } from "../admissions-promotion/demo-documents";
import { announcements, campusDraft, campuses, classes, mutation, noticeLogs } from "./fixtures";

test("reviewed draft and attachment versions must match publication approval", async()=>{
  const registrar=await api("registrar");
  const approver=await api("approver");
  const draft=campusDraft("Synthetic stale approval");
  const created=record(await data(await registrar.post(announcements,mutation(draft))));
  const id=String(created.id);
  const {action: _action,...fields}=draft;
  expect(_action).toBe("create");
  const revised=record(await data(await registrar.post(announcements,mutation({
    ...fields,action:"edit",noticeId:id,version:created.version,title:"Synthetic revised audience",
    audience:{type:"class",campusId:campuses.a1.campusId,classId:classes.source.id},
  }))));
  await expectDenied(await approver.post(announcements,mutation({action:"publish",noticeId:id,version:created.version})),409);
  expect(await data(await approver.get(announcements,{params:{id}}))).toMatchObject({status:"draft",version:revised.version});
  const file=syntheticPDF(100_000);
  const session=record(await data(await registrar.post("/api/v1/files/upload-sessions",mutation({
    noticeId:id,filename:"review-change.pdf",mime:"application/pdf",bytes:file.length,sha256:fileHash(file),
  }))));
  const path=`/api/v1/files/${session.id}`;
  await data(await registrar.post(path+"/chunks?index=0",{data:file,headers:{"Content-Type":"application/octet-stream","X-Content-SHA256":fileHash(file)}}));
  await data(await registrar.post(path+"/complete"));
  const reviewed=record(await data(await approver.get(announcements,{params:{id}})));
  expect(reviewed.version).toBe(Number(revised.version)+1);
  await expectDenied(await approver.post(announcements,mutation({action:"publish",noticeId:id,version:revised.version})),409);
  await expectDenied(await approver.post(announcements,mutation({action:"publish",noticeId:id})),400);
  const approval=mutation({action:"publish",noticeId:id,version:reviewed.version});
  const result=await data(await approver.post(announcements,approval));
  expect(result).toMatchObject({id,status:"published"});
  expect(await data(await approver.post(announcements,approval))).toEqual(result);
  const events=await data(await approver.get(noticeLogs,{params:{view:"events",noticeId:id}}));
  expect(events).toEqual(expect.arrayContaining([expect.objectContaining({recipientId:cohort.promote.studentId,recipientKind:"student"})]));
  expect(events).not.toEqual(expect.arrayContaining([expect.objectContaining({recipientId:cohort.graduate.studentId})]));
  expect(events).not.toEqual(expect.arrayContaining([expect.objectContaining({recipientId:cohort.unmapped.studentId})]));
});

test("notice pagination rejects an inaccessible cursor and preserves distinct matching pages", async()=>{
  const registrar=await api("registrar");
  const foreign=await api("other-campus");
  const foreignNotice=record(await data(await foreign.post(announcements,mutation({
    ...campusDraft("Synthetic foreign cursor"),audience:{type:"campus",campusId:campuses.a2.campusId},
  }))));
  await expectDenied(await registrar.get(announcements,{params:{after:String(foreignNotice.id)}}),404);
  const search="Synthetic pagination fixture";
  for(let n=0;n<27;n++) await data(await registrar.post(announcements,mutation(campusDraft(search+" "+n))));
  const first=await data(await registrar.get(announcements,{params:{q:search}}));
  if(!Array.isArray(first)) throw new Error("Expected array");
  expect(first).toHaveLength(25);
  const next=await data(await registrar.get(announcements,{params:{q:search,after:String(record(first.at(-1)).id)}}));
  if(!Array.isArray(next)) throw new Error("Expected second array");
  expect(next).toHaveLength(2);
  expect(new Set([...first,...next].map(item=>record(item).id)).size).toBe(27);
});
