import "server-only";
import { z } from "zod";
import { admissionChunkBytes, admissionDocumentMaxBytes, admissionDocumentTypes } from "@/lib/admission-file-policy";
import { noticeDocumentMaxBytes, noticeDocumentTypes, type NoticeDocumentType } from "@/lib/notice-file-policy";
import { audit, withReceipt } from "./admissions-data";
import { conflict, missingRecord } from "./admissions-api";
import { database, HttpError, inScope, type Actor } from "./database";
import { deleteAdmissionObject, getAdmissionObject, putAdmissionObject, privateAdmissionStorageConfigured, noticeBucket } from "@/lib/supabase/server";
import { matchesSignature, safeDisposition, sha256, validateFilename } from "./admission-file-validation";
import type { PoolClient } from "pg";
import { checkNoticeFileAccess } from "./announcements";
import { requireCapability } from "./session";

const fileDescriptor = { filename: z.string().trim().min(1).max(150), sha256: z.string().regex(/^[a-f0-9]{64}$/) };
export const createUploadSchema = z.union([
  z.strictObject({ ...fileDescriptor, applicationId: z.uuid(), mime: z.enum(admissionDocumentTypes),
    bytes: z.number().int().min(1).max(admissionDocumentMaxBytes) }),
  z.strictObject({ ...fileDescriptor, noticeId: z.uuid(), mime: z.enum(noticeDocumentTypes),
    bytes: z.number().int().min(1).max(noticeDocumentMaxBytes) }),
]);

type Identity = { id: string; school_id: string; campus_id: string; application_id: string | null; notice_id: string | null; filename: string };
type FileRow = Identity & { member_id: string; mime: NoticeDocumentType; bytes: number; sha256: string;
  state: "staging" | "finalized" | "cleaning" | "expired"; expired: boolean; chunk_hashes: string[] };
const fields = "id,school_id,campus_id,application_id,notice_id,member_id,filename,mime,bytes,sha256,state,chunk_hashes,expires_at <= now() as expired";
const terminalStatuses = ["accepted", "admitted", "rejected", "withdrawn"];

function objectPath(file: Identity) {
  // The path has no client-chosen segments except a normalized safe display-name suffix.
  const safeName = file.filename.replace(/[^a-zA-Z0-9._-]/g, "_") || "document";
  return [file.school_id, file.campus_id, file.application_id ?? file.notice_id, file.id, safeName].join("/");
}

const storageBucket = (file: Identity) => file.notice_id ? noticeBucket : undefined;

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

async function authorizeFile(connection: PoolClient, actor: Actor, file: FileRow, write: boolean) {
  if (file.notice_id) {
    await checkNoticeFileAccess(connection, actor, file.notice_id, write);
    return;
  }
  requireCapability(actor, "admissions");
  await checkApplication(connection, file.application_id ?? missingRecord(), write);
}

async function lockedUpload(connection: PoolClient, actor: Actor, id: string) {
  const ref = await lookup(connection, id);
  if (ref.member_id !== actor.member_id) missingRecord();
  // Notice publication and uploads serialize on the notice row before locking attachments.
  await authorizeFile(connection, actor, ref, ref.state !== "finalized");
  return lookup(connection, id, true);
}

export function startAdmissionUpload(actor: Actor, input: z.infer<typeof createUploadSchema>, key: string, requestId: string) {
  const filename = validateFilename(input.filename);
  const extensions: Record<NoticeDocumentType, RegExp> = {
    "application/pdf": /\.pdf$/i, "image/jpeg": /\.jpe?g$/i, "image/png": /\.png$/i, "image/webp": /\.webp$/i,
    "image/gif": /\.gif$/i,
  };
  if (!extensions[input.mime].test(filename)) throw new HttpError(400, "INVALID_REQUEST", "Filename extension and document type must agree.");
  const noticeId = "noticeId" in input ? input.noticeId : null;
  const applicationId = "applicationId" in input ? input.applicationId : null;
  const operation = noticeId ? "notices.file.start" : "admissions.file.start";
  return inScope(actor, async connection => {
    if (noticeId) await checkNoticeFileAccess(connection, actor, noticeId, true);
    else {
      requireCapability(actor, "admissions");
      await checkApplication(connection, applicationId ?? missingRecord(), true);
    }
    requireStorage();
    return withReceipt(connection, actor, operation, key, {...input,filename}, async () => {
      const count = await connection.query<{count:string}>(`select count(*) from school_admin.admission_files
        where (application_id=$1 or notice_id=$2) and state in ('staging','finalized') and (state='finalized' or expires_at>now())`,
      [applicationId, noticeId]);
      if(Number(count.rows[0].count)>=(noticeId ? 4 : 100)) conflict("This record has reached its document capacity.");
      const {rows:[file]} = await connection.query<{id:string}>(
        `insert into school_admin.admission_files (school_id,campus_id,application_id,notice_id,member_id,filename,mime,bytes,sha256)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
        [actor.school_id,actor.campus_id,applicationId,noticeId,actor.member_id,filename,input.mime,input.bytes,input.sha256],
      );
      await audit(connection,actor,operation,file.id,requestId,noticeId ? { noticeId } : { applicationId });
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

export function listNoticeFiles(actor: Actor, noticeId: string) {
  return inScope(actor, async connection => {
    await checkNoticeFileAccess(connection, actor, noticeId, false);
    const { rows } = await connection.query<FileRow>(`select ${fields} from school_admin.admission_files
      where notice_id=$1 and state='finalized' limit 1`, [noticeId]);
    return rows.map(fileInfo);
  });
}

export function saveAdmissionChunk(actor: Actor, id: string, index: number, content: Buffer) {
  return inScope(actor, async connection => {
    const file = await lockedUpload(connection,actor,id);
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

export async function finalizeAdmissionUpload(actor:Actor,id:string,requestId:string) {
  const result = await inScope(actor,async connection=>{
    const file=await lockedUpload(connection,actor,id);
    if(file.state==="finalized") return fileInfo(file);
    requireStaging(file,actor);
    requireStorage();
    const {rows}=await connection.query<{chunk_index:number;content:Buffer;sha256:string}>(
      "select chunk_index,content,sha256 from school_admin.admission_file_chunks where file_id=$1 order by chunk_index",[id]);
    if(rows.length!==Math.ceil(file.bytes/admissionChunkBytes) || rows.some((row,index)=>row.chunk_index!==index||sha256(row.content)!==row.sha256)) conflict("The upload is incomplete.");
    const content=Buffer.concat(rows.map(row=>row.content));
    if(content.length!==file.bytes||sha256(content)!==file.sha256||!matchesSignature(content,file.mime)) {
      if (file.notice_id) {
        await connection.query("update school_admin.admission_files set state='cleaning',expires_at=now() where id=$1",[id]);
        return null;
      }
      throw new HttpError(400,"INVALID_REQUEST","The document type, size or checksum is invalid.");
    }
    // Object key is immutable. If the provider committed before a lost ACK or DB rollback,
    // the adapter verifies the existing content before retrying the DB reference.
    await putAdmissionObject(objectPath(file),content,file.mime,file.sha256,storageBucket(file));
    if (file.notice_id) {
      // Replace the prior attachment in the same transaction. Cleanup owns obsolete object deletion.
      await connection.query(`update school_admin.admission_files set state='cleaning',finalized_at=null,
        chunk_hashes='{}',cleanup_lease_until=null,expires_at=now() where notice_id=$1 and state='finalized'`, [file.notice_id]);
    }
    await connection.query("update school_admin.admission_files set state='finalized',finalized_at=now(),chunk_hashes=$2 where id=$1",[id,rows.map(row=>row.sha256)]);
    await connection.query("delete from school_admin.admission_file_chunks where file_id=$1",[id]);
    // A finalized replacement changes the reviewed notice content just as an edit does.
    if (file.notice_id) await connection.query("update school_admin.announcements set version=version+1 where id=$1",[file.notice_id]);
    await audit(connection,actor,file.notice_id ? "notices.file.finalize" : "admissions.file.finalize",id,requestId,
      {...(file.notice_id ? {noticeId:file.notice_id} : {applicationId:file.application_id}),bytes:file.bytes,mime:file.mime});
    return fileInfo(file);
  });
  if (!result) throw new HttpError(400,"INVALID_REQUEST","The document type, size or checksum is invalid.");
  return result;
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
    await authorizeFile(connection,actor,file,false);
    requireStorage();
    const range=byteRange(request.headers.get("Range"),file.bytes);
    const headers=new Headers({"Cache-Control":"private, no-store","Content-Type":file.mime,"Content-Disposition":safeDisposition(file.filename),
      "X-Content-Type-Options":"nosniff","Accept-Ranges":"bytes","X-Document-Bytes":String(file.bytes)});
    if(range===false){
      headers.set("Content-Range",`bytes */${file.bytes}`);
      return new Response(null,{status:416,headers});
    }
    const content=await getAdmissionObject(objectPath(file),range?`bytes=${range.start}-${range.end}`:null,request.method==="HEAD",storageBucket(file));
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

export async function cleanExpiredAdmissionFiles(noticeFiles = false) {
  requireStorage();
  const db=await database();
  const {rows}=await db.query<Identity>("select * from school_admin.claim_expired_admission_files($1)",[noticeFiles]);
  let cleaned=0;
  for(const file of rows){
    try{
      await deleteAdmissionObject(objectPath(file),storageBucket(file));
      await db.query("select school_admin.finish_expired_admission_file($1)",[file.id]);
      cleaned++;
    }catch{
      // A durable lease makes these exact objects retryable after provider failure or crash.
      console.error("Private file cleanup requires retry.");
    }
  }
  return {claimed:rows.length,cleaned};
}
