import { Client } from "pg";
import { expect,test } from "vitest";
import { api,data,expectDenied,record } from "../admissions-promotion/api-fixtures";
import { demoDocuments,fileHash } from "../admissions-promotion/demo-documents";
import { announcements,campusDraft,chunkBytes,maxNoticeBytes,mutation,noticeJobs } from "./fixtures";

test("notice attachments round trip supported media, replace atomically, and inherit only published school-wide scope",async()=>{
  const owner=await api("owner-admin");
  const otherCampus=await api("other-campus");
  const otherSchool=await api("other-school");
  const worker=await api();
  const created=record(await data(await owner.post(announcements,mutation({
    ...campusDraft("Synthetic school attachment scope"),audience:{type:"school"},
  }))));
  const noticeId=String(created.id);
  const gif={name:"demo.gif",mimeType:"image/gif",buffer:Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7","base64")};
  const docs=[...demoDocuments(),gif];
  const base="/api/v1/files";
  const uploaded:string[]=[];
  for(const fixture of docs){
    const descriptor={noticeId,filename:fixture.name,mime:fixture.mimeType,bytes:fixture.buffer.length,sha256:fileHash(fixture.buffer)};
    await expectDenied(await owner.post(base+"/upload-sessions",mutation({...descriptor,bytes:maxNoticeBytes+1})),400);
    const session=record(await data(await owner.post(base+"/upload-sessions",mutation(descriptor))));
    const id=String(session.id);
    const path=base+"/"+id;
    for(let offset=0;offset<fixture.buffer.length;offset+=chunkBytes){
      const chunk=fixture.buffer.subarray(offset,offset+chunkBytes);
      await data(await owner.post(path+"/chunks?index="+offset/chunkBytes,{
        data:chunk,headers:{"Content-Type":"application/octet-stream","X-Content-SHA256":fileHash(chunk)},
      }));
    }
    await data(await owner.post(path+"/complete"));
    const response=await owner.get(path);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe(fixture.mimeType);
    expect(fileHash(await response.body())).toBe(descriptor.sha256);
    await expectDenied(await otherCampus.get(path),404);
    await expectDenied(await otherSchool.get(path),404);
    for(const old of uploaded) await expectDenied(await owner.get(base+"/"+old),404);
    uploaded.push(id);
    expect(await data(await owner.get(base+"/upload-sessions",{params:{noticeId}}))).toMatchObject([{id,filename:fixture.name}]);
  }
  const current=uploaded.at(-1);
  if(!current) throw new Error("Expected uploaded attachment");
  const currentPath=base+"/"+current;
  const reviewed=record(await data(await owner.get(announcements,{params:{id:noticeId}})));
  await data(await owner.post(announcements,mutation({action:"publish",noticeId,version:reviewed.version})));
  const received=await otherCampus.get(currentPath);
  expect(received.status()).toBe(200);
  expect(fileHash(await received.body())).toBe(fileHash(gif.buffer));
  expect((await otherCampus.head(currentPath)).headers()["x-document-bytes"]).toBe(String(gif.buffer.length));
  expect((await otherCampus.get(currentPath,{headers:{Range:"bytes=0-5"}})).status()).toBe(206);
  await expectDenied(await otherSchool.get(currentPath),404);
  await data(await owner.post(announcements,mutation({action:"withdraw",noticeId})));
  await expectDenied(await otherCampus.get(currentPath),404);
  expect((await owner.get(currentPath)).status()).toBe(200);

  const dbUrl=process.env.ADMISSIONS_TEST_MAINTENANCE_URL;
  const provider=process.env.SUPABASE_URL;
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const secret=process.env.CRON_SECRET;
  if(!dbUrl||!provider||!key||!secret||new URL(dbUrl).hostname!=="127.0.0.1"||new URL(provider).hostname!=="127.0.0.1") throw new Error("Disposable loopback fixtures required.");
  const db=new Client({connectionString:dbUrl});
  await db.connect();
  try{
    const oldIds=uploaded.slice(0,-1);
    const {rows}=await db.query<{id:string;school_id:string;campus_id:string;filename:string;state:string}>(
      "select id,school_id,campus_id,filename,state from school_admin.admission_files where id=any($1::uuid[])",[oldIds]);
    expect(rows).toHaveLength(oldIds.length);
    expect(rows.every(row=>row.state==="cleaning")).toBe(true);
    const cleanup=await worker.post(noticeJobs,{headers:{Authorization:"Bearer "+secret}});
    expect(cleanup.status()).toBe(200);
    for(const old of rows){
      const url=new URL("/storage/v1/object/authenticated/school-notices-private/"+[old.school_id,old.campus_id,noticeId,old.id,old.filename].join("/"),provider);
      const result=await fetch(url,{headers:{apikey:key}});
      expect(result.status).toBe(404);
      await result.body?.cancel();
    }
    const retired=await db.query("select state from school_admin.admission_files where id=any($1::uuid[])",[oldIds]);
    expect(retired.rows.every(row=>row.state==="expired")).toBe(true);
    expect((await owner.get(currentPath)).status()).toBe(200);
  }finally{await db.end();}
},60_000);
