import { createHash, randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { Client } from "pg";
import { api, data, expectDenied, record } from "./api-fixtures";
import { classes } from "./fixtures";
import { demoDocuments, maxBytes } from "./demo-documents";

const endpoint = "/api/v1/files";
const sessions = `${endpoint}/upload-sessions`;
const digest = (body: Buffer) => createHash("sha256").update(body).digest("hex");
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/zgAAAAASUVORK5CYII=", "base64");

test("FR-STU-005 private admission files are scoped, validated and repeat safe", async () => {
  const registrar = await api("registrar");
  const approver = await api("approver");
  const campus = await api("other-campus");
  const school = await api("other-school");
  const anonymous = await api();
  const cashier = await api("cashier");
  const created = record(await data(await registrar.post("/api/v1/admissions", {
    data: { action: "create", name: "Synthetic attachment intake", classId: classes.promoted.id },
    headers: { "Idempotency-Key": randomUUID() },
  })));
  const applicationId = String(created.id);
  const body = { applicationId, filename: "synthetic-lost-ack.png", mime: "image/png", bytes: png.length, sha256: digest(png) };
  const command = { data: body, headers: { "Idempotency-Key": randomUUID() } };
  await expectDenied(await anonymous.post(sessions, command), 401);
  await expectDenied(await cashier.post(sessions, command), 403);
  await expectDenied(await campus.post(sessions, command), 404);
  await expectDenied(await school.post(sessions, command), 404);
  await expectDenied(await registrar.post(sessions, { ...command, headers: { ...command.headers, Origin: "https://untrusted.example" } }), 403);
  await expectDenied(await registrar.post(sessions, { data: { ...body, bytes: 5_242_881 }, headers: { "Idempotency-Key": randomUUID() } }), 400);
  await expectDenied(await registrar.post(sessions, { data: { ...body, mime: "text/html" }, headers: { "Idempotency-Key": randomUUID() } }), 400);

  const upload = record(await data(await registrar.post(sessions, command)));
  const id = String(upload.id);
  expect(upload).not.toHaveProperty("path");
  expect(await data(await registrar.post(sessions, command))).toEqual(upload);
  await expectDenied(await registrar.post(sessions, { ...command, data: { ...body, filename: "changed.png" } }), 409);
  const file = `${endpoint}/${id}`;
  const chunk = `${file}/chunks?index=0`;
  const complete = `${file}/complete`;
  const payload = { data: png, headers: { "Content-Type": "application/octet-stream", "X-Content-SHA256": digest(png) } };
  await expectDenied(await approver.post(chunk, payload), 404);
  await expectDenied(await school.post(chunk, payload), 404);
  await expectDenied(await registrar.post(complete), 409);
  await expectDenied(await registrar.get(file), 404);
  await expectDenied(await registrar.post(chunk, { ...payload, headers: { ...payload.headers, "X-Content-SHA256": "0".repeat(64) } }), 400);
  await data(await registrar.post(chunk, payload));
  await data(await registrar.post(chunk, payload));
  const changed = Buffer.from(png); changed[15] ^= 1;
  await expectDenied(await registrar.post(chunk, { data: changed, headers: { ...payload.headers, "X-Content-SHA256": digest(changed) } }), 409);
  const final = await data(await registrar.post(complete));
  expect(await data(await registrar.post(complete))).toEqual(final);
  await data(await registrar.post(chunk, payload));
  await expectDenied(await registrar.post(chunk, { data: changed, headers: { ...payload.headers, "X-Content-SHA256": digest(changed) } }), 409);
  expect(await data(await approver.get(sessions, { params: { applicationId } }))).toEqual([expect.objectContaining({ id, filename: body.filename, bytes: png.length })]);
  await expectDenied(await school.get(sessions, { params: { applicationId } }), 404);
  await expectDenied(await campus.get(file), 404);
  await expectDenied(await school.get(file), 404);
  await expectDenied(await anonymous.get(file), 401);
  const downloaded = await approver.get(file);
  expect(downloaded.status()).toBe(200);
  expect(downloaded.headers()["cache-control"]).toBe("private, no-store");
  expect(downloaded.headers()["content-disposition"]).toContain("attachment;");
  expect(downloaded.headers()["x-content-type-options"]).toBe("nosniff");
  expect(await downloaded.body()).toEqual(png);
  const head = await approver.head(file);
  expect(head.status()).toBe(200);
  // Next 16's send-response intentionally drops Content-Length from dynamic
  // responses; HEAD may omit it under HTTP rules. Assert explicit verified
  // document size and the absence of a response body instead.
  expect(head.headers()["x-document-bytes"]).toBe(String(png.length));
  expect(head.headers()["cache-control"]).toBe("private, no-store");
  expect(head.headers()["content-type"]).toBe("image/png");
  expect(await head.body()).toHaveLength(0);
  if(head.headers()["content-length"]!==undefined) expect(head.headers()["content-length"]).toBe(String(png.length));
  const range = await approver.get(file, { headers: { Range: "bytes=0-7" } });
  expect(range.status()).toBe(206);
  expect(range.headers()["content-range"]).toBe(`bytes 0-7/${png.length}`);
  expect(await range.body()).toEqual(png.subarray(0, 8));
  expect((await school.head(file)).status()).toBe(404);
  expect((await school.get(file, { headers: { Range: "bytes=0-7" } })).status()).toBe(404);

  const bogus = Buffer.from("<html>not a PNG</html>");
  const spoof = record(await data(await registrar.post(sessions, {
    data: { ...body, bytes: bogus.length, sha256: digest(bogus) }, headers: { "Idempotency-Key": randomUUID() },
  })));
  await data(await registrar.post(`${endpoint}/${spoof.id}/chunks?index=0`, {
    data: bogus, headers: { "Content-Type": "application/octet-stream", "X-Content-SHA256": digest(bogus) },
  }));
  await expectDenied(await registrar.post(`${endpoint}/${spoof.id}/complete`), 400);
  await expectDenied(await registrar.get(`${endpoint}/${spoof.id}`), 404);
}, 30_000);


test("FR-STU-005 exact 5 MiB boundary, ordered chunks and expired orphan cleanup", async () => {
  const actor = await api("registrar");
  const created = record(await data(await actor.post("/api/v1/admissions", {
    data: { action: "create", name: "Synthetic sized attachment intake", classId: classes.promoted.id },
    headers: { "Idempotency-Key": randomUUID() },
  })));
  const applicationId=String(created.id);
  const buildStart=async (filename:string,mime:string,content:Buffer)=>{
    const file=record(await data(await actor.post(sessions,{
      data:{applicationId,filename,mime,bytes:content.length,sha256:digest(content)},
      headers:{"Idempotency-Key":randomUUID()},
    })));
    return String(file.id);
  };
  const samples=demoDocuments();
  const pdf=samples[0].buffer;
  for(const sample of samples){
    expect(sample.buffer.length).toBe(maxBytes);
    await expectDenied(await actor.post(sessions,{
      data:{applicationId,filename:sample.name,mime:sample.mimeType,bytes:maxBytes+1,sha256:digest(sample.buffer)},
      headers:{"Idempotency-Key":randomUUID()},
    }),400);
  }
  await expectDenied(await actor.post(sessions,{
    data:{applicationId,filename:"unsupported.gif",mime:"image/gif",bytes:png.length,sha256:digest(png)},
    headers:{"Idempotency-Key":randomUUID()},
  }),400);
  const id=await buildStart("boundary.pdf","application/pdf",pdf);
  const sendChunk=(id:string,index:number,content:Buffer)=>actor.post(`${endpoint}/${id}/chunks?index=${index}`,{
    data:content,headers:{"Content-Type":"application/octet-stream","X-Content-SHA256":digest(content)},
  });
  const chunks=[pdf.subarray(0,2_097_152),pdf.subarray(2_097_152,4_194_304),pdf.subarray(4_194_304)];
  await expectDenied(await sendChunk(id,1,chunks[1]),409);
  await expectDenied(await sendChunk(id,0,Buffer.alloc(2_097_153)),413);
  for(const [index,part] of chunks.entries()) await data(await sendChunk(id,index,part));
  await data(await actor.post(`${endpoint}/${id}/complete`));
  const file=await actor.get(`${endpoint}/${id}`);
  expect(file.status()).toBe(200);
  expect(digest(await file.body())).toBe(digest(pdf));
  const range=await actor.get(`${endpoint}/${id}`,{headers:{Range:"bytes=-7"}});
  expect(range.status()).toBe(206);
  expect(await range.body()).toEqual(pdf.subarray(-7));
  expect((await actor.get(`${endpoint}/${id}`,{headers:{Range:"bytes=5242880-5242890"}})).status()).toBe(416);

  const dbUrl=process.env.ADMISSIONS_TEST_MAINTENANCE_URL;
  const provider=process.env.SUPABASE_URL;
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const secret=process.env.CRON_SECRET;
  if(!dbUrl || !provider || !key || !secret || new URL(dbUrl).hostname!=="127.0.0.1" ||
    new URL(provider).hostname!=="127.0.0.1") throw new Error("Disposable loopback fixtures required");
  const db=new Client({connectionString:dbUrl});
  await db.connect();
  const failedId=await buildStart("synthetic-failed-reference.png","image/png",png);
  try {
    // Inject a database failure after the mock Storage write. The file must not
    // become visible until the metadata/reference and audit transaction commits.
    await db.query(`create or replace function school_admin.test_file_reference_failure() returns trigger
      language plpgsql as $$ begin
      if new.filename='synthetic-failed-reference.png' and new.state='finalized' then raise exception 'Synthetic failed reference'; end if;
      return new; end $$;
      create trigger test_file_reference_failure before update on school_admin.admission_files
        for each row execute function school_admin.test_file_reference_failure();`);
    await data(await sendChunk(failedId,0,png));
    await expectDenied(await actor.post(`${endpoint}/${failedId}/complete`),503);
    await expectDenied(await actor.get(`${endpoint}/${failedId}`),404);
    const fixtureResult=await db.query<{school_id:string;campus_id:string;application_id:string;filename:string;state:string}>(
      "select school_id,campus_id,application_id,filename,state from school_admin.admission_files where id=$1",[failedId]);
    const row=fixtureResult.rows[0];
    expect(row.state).toBe("staging");
    const objectUrl=new URL("/storage/v1/object/authenticated/school-admissions-private/"+[row.school_id,row.campus_id,row.application_id,failedId,row.filename].join("/"),provider);
    const fetchObject=()=>fetch(objectUrl,{headers:{apikey:key}});
    const orphan=await fetchObject();
    expect(orphan.status).toBe(200);
    await orphan.body?.cancel();
    await db.query("update school_admin.admission_files set expires_at=now()-interval '1 minute' where id=$1",[failedId]);
    await expectDenied(await sendChunk(failedId,0,png),409);
    await expectDenied(await actor.post(`${endpoint}/${failedId}/complete`),409);
    const cleanup="/api/v1/internal/admission-file-cleanup";
    expect((await actor.post(cleanup)).status()).toBe(403);
    const cleaned=await actor.post(cleanup,{headers:{Authorization:`Bearer ${secret}`}});
    expect(cleaned.status()).toBe(200);
    expect(await cleaned.json()).toMatchObject({cleaned:1});
    const removed=await fetchObject();
    expect(removed.status).toBe(404);
    await removed.body?.cancel();
    expect((await db.query("select state from school_admin.admission_files where id=$1",[failedId])).rows[0].state).toBe("expired");
    expect((await db.query("select 1 from school_admin.admission_file_chunks where file_id=$1",[failedId])).rowCount).toBe(0);
    await expectDenied(await actor.get(`${endpoint}/${failedId}`),404);
    expect((await actor.get(`${endpoint}/${id}`)).status()).toBe(200);
  } finally {
    await db.query("drop trigger if exists test_file_reference_failure on school_admin.admission_files");
    await db.end();
  }
}, 60_000);

