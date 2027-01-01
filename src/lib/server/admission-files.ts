import "server-only";
import { z } from "zod";
import { admissionChunkBytes, admissionDocumentMaxBytes, admissionDocumentTypes, type AdmissionDocumentType } from "@/lib/admission-file-policy";
import { audit, withReceipt } from "./admissions-data";
import { conflict, missingRecord } from "./admissions-api";
import { database, HttpError, inScope, type Actor } from "./database";
import { deleteAdmissionObject, getAdmissionObject, putAdmissionObject, privateAdmissionStorageConfigured } from "@/lib/supabase/server";
import { matchesSignature, safeDisposition, sha256, validateFilename } from "./admission-file-validation";
import type { PoolClient } from "pg";

export const createUploadSchema = z.object({
  applicationId: z.uuid(), filename: z.string().trim().min(1).max(150), mime: z.enum(admissionDocumentTypes),
  bytes: z.number().int().min(1).max(admissionDocumentMaxBytes), sha256: z.string().regex(/^[a-f0-9]{64}$/),
});

type Identity = { id: string; school_id: string; campus_id: string; application_id: string; filename: string };
type FileRow = Identity & { member_id: string; mime: AdmissionDocumentType; bytes: number; sha256: string;
  state: "staging" | "finalized" | "cleaning" | "expired"; expired: boolean; chunk_hashes: string[] };
const fields = "id,school_id,campus_id,application_id,member_id,filename,mime,bytes,sha256,state,chunk_hashes,expires_at <= now() as expired";
const terminalStatuses = ["accepted", "admitted", "rejected", "withdrawn"];

function objectPath(file: Identity) {
  // The path has no client-chosen segments except a normalized safe display-name suffix.
  const safeName = file.filename.replace(/[^a-zA-Z0-9._-]/g, "_") || "document";
  return [file.school_id, file.campus_id, file.application_id, file.id, safeName].join("/");
}

function fileInfo(file: FileRow) {
  return { id: file.id, filename: file.filename, mime: file.mime, bytes: file.bytes };
}
function requireStorage() {
  if (!privateAdmissionStorageConfigured()) throw new HttpError(503,"UNAVAILABLE","Private document storage is not configured.");
}
async function checkApplication(connection: PoolClient, id: string, mutable = false) {
  const result = await connection.query<{ status: string }>(
    "select status from school_admin.applications where id = $1" + (mutable ? " for update" : ""), [id],
  );
  const app = result.rows[0];
  if (!app) missingRecord();
  if (mutable && terminalStatuses.includes(app.status)) conflict("This application can no longer be edited.");
}

async function lookup(connection: PoolClient, id: string, lock = false) {
  const { rows: [file] } = await connection.query<FileRow>(
    `select ${fields} from school_admin.admission_files where id = $1${lock ? " for update" : ""}`, [id],
  );
  return file ?? missingRecord();
}
function requireStaging(file: FileRow, actor: Actor) {
  if (file.member_id !== actor.member_id) missingRecord();
  if (file.state !== "staging" || file.expired) conflict("The upload session has expired or is closed.");
}

export function startAdmissionUpload(actor: Actor, input: z.infer<typeof createUploadSchema>, key: string, requestId: string) {
  const filename = validateFilename(input.filename);
  const extensions: Record<AdmissionDocumentType, RegExp> = {
    "application/pdf": /\.pdf$/i, "image/jpeg": /\.jpe?g$/i, "image/png": /\.png$/i, "image/webp": /\.webp$/i,
  };
  if (!extensions[input.mime].test(filename)) throw new HttpError(400, "INVALID_REQUEST", "Filename extension and document type must agree.");
  return inScope(actor, async connection => {
    await checkApplication(connection,input.applicationId,true);
    requireStorage();
    return withReceipt(connection, actor, "admissions.file.start", key, {...input,filename}, async () => {
      const count = await connection.query<{count:string}>("select count(*) from school_admin.admission_files where application_id=$1 and state in ('staging','finalized') and (state='finalized' or expires_at>now())",[input.applicationId]);
      if(Number(count.rows[0].count)>=100) conflict("This application has reached its document capacity.");
      const {rows:[file]} = await connection.query<{id:string}>(
        `insert into school_admin.admission_files (school_id,campus_id,application_id,member_id,filename,mime,bytes,sha256)
         values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
        [actor.school_id,actor.campus_id,input.applicationId,actor.member_id,filename,input.mime,input.bytes,input.sha256],
      );
      await audit(connection,actor,"admissions.file.start",file.id,requestId,{applicationId:input.applicationId});
      return {id:file.id,chunkBytes:admissionChunkBytes};
    });
  });
}

export function listAdmissionFiles(actor: Actor, applicationId: string) {
  return inScope(actor, async connection => {
    await checkApplication(connection,applicationId);
    const {rows} = await connection.query<FileRow>(`select ${fields} from school_admin.admission_files
      where application_id=$1 and state='finalized' order by created_at,id limit 100`,[applicationId]);
    return rows.map(fileInfo);
  });
}

export function saveAdmissionChunk(actor: Actor, id: string, index: number, content: Buffer) {
  return inScope(actor, async connection => {
    const file = await lookup(connection,id,true);
    if(file.member_id!==actor.member_id) missingRecord();
    const total = Math.ceil(file.bytes / admissionChunkBytes);
    const bytes = Math.min(admissionChunkBytes,file.bytes - index*admissionChunkBytes);
    if (!Number.isSafeInteger(index) || index<0 || index>=total || content.length!==bytes) {
      throw new HttpError(400,"INVALID_REQUEST","The chunk size or index is invalid.");
    }
    const checksum=sha256(content);
    if(file.state==='finalized') {
      if(file.chunk_hashes[index]!==checksum) conflict("That chunk has changed.");
      return {id,index};
    }
    requireStaging(file,actor);
    await checkApplication(connection,file.application_id,true);
    const {rows} = await connection.query<{chunk_index:number;sha256:string}>(
      "select chunk_index,sha256 from school_admin.admission_file_chunks where file_id=$1 order by chunk_index",[id]);
    const existing=rows.find(row=>row.chunk_index===index);
    if (existing) {
      if (existing.sha256!==checksum) conflict("That chunk has changed.");
      return {id,index};
    }
    if (index!==rows.length) conflict("Send chunks in order.");
    await connection.query(
      "insert into school_admin.admission_file_chunks(school_id,campus_id,file_id,chunk_index,sha256,content) values($1,$2,$3,$4,$5,$6)",
      [actor.school_id,actor.campus_id,id,index,checksum,content]);
    return {id,index};
  });
}

export function finalizeAdmissionUpload(actor:Actor,id:string,requestId:string) {
  return inScope(actor,async connection=>{
    const file=await lookup(connection,id,true);
    if (file.member_id!==actor.member_id) missingRecord();
    if(file.state==="finalized") return fileInfo(file);
    requireStaging(file,actor);
    await checkApplication(connection,file.application_id,true);
    requireStorage();
    const {rows}=await connection.query<{chunk_index:number;content:Buffer;sha256:string}>(
      "select chunk_index,content,sha256 from school_admin.admission_file_chunks where file_id=$1 order by chunk_index",[id]);
    if(rows.length!==Math.ceil(file.bytes/admissionChunkBytes) || rows.some((row,index)=>row.chunk_index!==index||sha256(row.content)!==row.sha256)) conflict("The upload is incomplete.");
    const content=Buffer.concat(rows.map(row=>row.content));
    if(content.length!==file.bytes||sha256(content)!==file.sha256||!matchesSignature(content,file.mime)) {
      throw new HttpError(400,"INVALID_REQUEST","The document type, size or checksum is invalid.");
    }
    // Object key is immutable. If the provider committed before a lost ACK or DB rollback,
    // the adapter verifies the existing content before retrying the DB reference.
    await putAdmissionObject(objectPath(file),content,file.mime,file.sha256);
    await connection.query("update school_admin.admission_files set state='finalized',finalized_at=now(),chunk_hashes=$2 where id=$1",[id,rows.map(row=>row.sha256)]);
    await connection.query("delete from school_admin.admission_file_chunks where file_id=$1",[id]);
    await audit(connection,actor,"admissions.file.finalize",id,requestId,{applicationId:file.application_id,bytes:file.bytes,mime:file.mime});
    return fileInfo(file);
  });
}

function byteRange(raw:string|null,bytes:number) {
  if(!raw) return null;
  const match=/^bytes=(\d*)-(\d*)$/.exec(raw);
  if(!match||(!match[1]&&!match[2])) return false;
  const start=match[1]?Number(match[1]):Math.max(0,bytes-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(bytes-1,Number(match[2])):bytes-1;
  return Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=0&&start<=end&&start<bytes?{start,end}:false;
}

export function serveAdmissionFile(actor:Actor,id:string,request:Request) {
  return inScope(actor,async connection=>{
    const file=await lookup(connection,id);
    if(file.state!=="finalized") missingRecord();
    await checkApplication(connection,file.application_id);
    requireStorage();
    const range=byteRange(request.headers.get("Range"),file.bytes);
    const headers=new Headers({"Cache-Control":"private, no-store","Content-Type":file.mime,"Content-Disposition":safeDisposition(file.filename),
      "X-Content-Type-Options":"nosniff","Accept-Ranges":"bytes","X-Document-Bytes":String(file.bytes)});
    if(range===false){
      headers.set("Content-Range",`bytes */${file.bytes}`);
      return new Response(null,{status:416,headers});
    }
    const content=await getAdmissionObject(objectPath(file),range?`bytes=${range.start}-${range.end}`:null,request.method==="HEAD");
    const size=range?range.end-range.start+1:file.bytes;
    const status=range?206:200;
    if(content.status!==status||Number(content.headers.get("Content-Length"))!==size ||
      (range&&content.headers.get("Content-Range")!==`bytes ${range.start}-${range.end}/${file.bytes}`)) {
      await content.body?.cancel();
      throw new HttpError(503,"UNAVAILABLE","The private document could not be retrieved.");
    }
    headers.set("Content-Length",String(size));
    if(range) headers.set("Content-Range",`bytes ${range.start}-${range.end}/${file.bytes}`);
    return new Response(request.method==="HEAD"?null:content.body,{status,headers});
  });
}

export async function cleanExpiredAdmissionFiles() {
  requireStorage();
  const db=await database();
  const {rows}=await db.query<Identity>("select * from school_admin.claim_expired_admission_files()");
  let cleaned=0;
  for(const file of rows){
    try{
      await deleteAdmissionObject(objectPath(file));
      await db.query("select school_admin.finish_expired_admission_file($1)",[file.id]);
      cleaned++;
    }catch{
      // A durable lease makes these exact objects retryable after provider failure or crash.
      console.error("Private file cleanup requires retry.");
    }
  }
  return {claimed:rows.length,cleaned};
}
