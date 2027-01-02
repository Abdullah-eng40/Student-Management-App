import "server-only";
import type { PoolClient } from "pg";
import { audit,schoolLocalDate,withReceipt } from "./admissions-data";
import { randomUUID } from "node:crypto";
import { writeNoticeInScope } from "./announcements";
import { conflict, missingRecord } from "./admissions-api";
import { HttpError, inScope, type Actor } from "./database";
import { announcementsEnabled,classesCatalogEnabled,requireCapability } from "./session";
import { currentSchoolDay } from "./catalog-read";
import { schoolDate } from "@/lib/classes-calendar/contracts";
import { permits } from "@/lib/tenancy-permissions";
import { catalogPullSchema, cursorSchema, maxOfflineCatalogSize, maxOfflineRosterSize, pullSchema, rosterPullSchema, type TrustedDevice,type SyncMutation,type MutationResult } from "@/lib/offline/contracts";

export function offlineSyncEnabled() {
  return process.env.OFFLINE_SYNC_ENABLED === "true";
}
function requireSync() {
  if (!offlineSyncEnabled()) throw new HttpError(404,"NOT_FOUND","Offline sync is not enabled.");
}
export function workspaceScope(actor:Actor) {
  return {schoolId:actor.school_id,campusId:actor.campus_id,actorId:actor.member_id,role:actor.role};
}
type DeviceRow = {id:string;role:string;issued_at:Date;expires_at:Date;revoked_at:Date|null};
function leaseHours() {
  const hours = Number(process.env.OFFLINE_LEASE_HOURS || 24);
  if (!Number.isInteger(hours) || hours<1 || hours>24) throw new HttpError(503,"UNAVAILABLE","Offline lease is not configured.");
  return hours;
}
function describe(actor:Actor,row:DeviceRow):TrustedDevice {
  return {scope:{...workspaceScope(actor),deviceId:row.id},
    lease:{issuedAt:row.issued_at.getTime(),expiresAt:row.expires_at.getTime()},serverTime:Date.now()};
}
async function lookup(connection:PoolClient,id:string) {
  const {rows:[row]}=await connection.query<DeviceRow>("select id,role,issued_at,expires_at,revoked_at from school_admin.sync_devices where id=$1 for update",[id]);
  return row ?? missingRecord();
}
async function verifiedDevice(connection:PoolClient,actor:Actor,id:string) {
  const row=await lookup(connection,id);
  if(row.revoked_at||row.role!==actor.role)throw new HttpError(403,"FORBIDDEN","Device trust was revoked. Sign in and review the device.");
  if(row.expires_at.getTime()<=Date.now())throw new HttpError(409,"LEASE_EXPIRED","Renew this device online.");
  return describe(actor,row);
}
export function enrollDevice(actor:Actor,id:string,requestId:string) {
  requireSync();
  return inScope(actor,async connection=>{
    const {rows:[existing]}=await connection.query<DeviceRow>("select id,role,issued_at,expires_at,revoked_at from school_admin.sync_devices where id=$1 for update",[id]);
    if(existing) {
      if(existing.revoked_at||existing.role!==actor.role) conflict("That device grant cannot be reused.");
      if(existing.expires_at.getTime()>Date.now())return describe(actor,existing);
      const {rows:[renewed]}=await connection.query<DeviceRow>(`with clock as (select clock_timestamp() as issued)
        update school_admin.sync_devices set issued_at=clock.issued,expires_at=clock.issued+make_interval(hours=>$2)
        from clock where id=$1 returning id,role,issued_at,expires_at,revoked_at`,[id,leaseHours()]);
      await audit(connection,actor,"sync.device.renew",id,requestId,{});
      return describe(actor,renewed);
    }
    const {rows:[row]}=await connection.query<DeviceRow>(
      `with clock as (select clock_timestamp() as issued)
       insert into school_admin.sync_devices(id,school_id,campus_id,member_id,role,issued_at,expires_at)
       select $1,$2,$3,$4,$5,issued,issued+make_interval(hours=>$6) from clock
       on conflict do nothing returning id,role,issued_at,expires_at,revoked_at`,
      [id,actor.school_id,actor.campus_id,actor.member_id,actor.role,leaseHours()]);
    if(!row) conflict("That device grant cannot be reused.");
    await audit(connection,actor,"sync.device.enroll",id,requestId,{});
    return describe(actor,row);
  });
}
export function deviceStatus(actor:Actor,id:string) {
  requireSync();
  return inScope(actor,connection=>verifiedDevice(connection,actor,id));
}
export function revokeDevice(actor:Actor,id:string,requestId:string) {
  requireSync();
  return inScope(actor,async connection=>{
    const row=await lookup(connection,id);
    if(!row.revoked_at) {
      await connection.query("update school_admin.sync_devices set revoked_at=clock_timestamp() where id=$1",[id]);
      await audit(connection,actor,"sync.device.revoke",id,requestId,{});
    }
    return {deviceId:id,revoked:true};
  });
}

export function offlineRosterClasses(actor: Actor) {
  requireSync();
  requireCapability(actor, "student-records");
  return inScope(actor, async connection => {
    const today = await schoolLocalDate(connection, actor);
    const { rows } = await connection.query<{ id: string; label: string }>(
      `select c.id, c.name || ' · ' || y.name as label
       from school_admin.classes c
       join school_admin.academic_years y on (y.school_id,y.campus_id,y.id)=(c.school_id,c.campus_id,c.year_id)
       where c.archived_at is null and y.archived_at is null and $1::date between y.starts_on and y.ends_on
       order by c.name,c.id limit 100`, [today],
    );
    return rows;
  });
}

export function pullOfflineRoster(actor: Actor, deviceId: string, classId: string) {
  requireSync();
  requireCapability(actor, "student-records");
  return inScope(actor, async connection => {
    const device = await verifiedDevice(connection, actor, deviceId);
    const today = await schoolLocalDate(connection, actor);
    const { rows: [selected] } = await connection.query<{ label: string }>(
      `select c.name || ' · ' || y.name as label
       from school_admin.classes c
       join school_admin.academic_years y on (y.school_id,y.campus_id,y.id)=(c.school_id,c.campus_id,c.year_id)
       where c.id=$1 and c.archived_at is null and y.archived_at is null and $2::date between y.starts_on and y.ends_on`, [classId, today],
    );
    if (!selected) throw new HttpError(404, "ROSTER_UNAVAILABLE", "The requested class roster is unavailable.");
    const { rows: students } = await connection.query(
      `select distinct s.id,s.name,s.admission_no as "admissionNo"
       from school_admin.enrollments e
       join school_admin.students s on (s.school_id,s.campus_id,s.id)=(e.school_id,e.campus_id,e.student_id)
       where e.class_id=$1 and e.effective_from<=$2::date and (e.effective_to is null or e.effective_to>=$2::date)
         and s.status='active'
       order by s.name,s.id limit $3`, [classId, today, maxOfflineRosterSize + 1],
    );
    if (students.length > maxOfflineRosterSize) throw new HttpError(422, "ROSTER_TOO_LARGE", "This class exceeds the offline roster limit.");
    return rosterPullSchema.parse({ device, roster: { classId, label: selected.label, savedAt: Date.now(), students } });
  });
}

export function pullOfflineCatalog(actor: Actor, deviceId: string, requested: string | null) {
  requireSync();
  if (!classesCatalogEnabled()) throw new HttpError(422, "CATALOG_UNAVAILABLE", "Offline class calendar is unavailable.");
  requireCapability(actor, "catalog");
  const date = schoolDate.optional().safeParse(requested ?? undefined);
  if (!date.success) throw new HttpError(400, "INVALID_REQUEST", "Check the school date.");
  return inScope(actor, async connection => {
    const device = await verifiedDevice(connection, actor, deviceId);
    const day = await currentSchoolDay(connection, actor, date.data);
    const { rows: classes } = await connection.query(
      `select c.id,c.name,y.name as year from school_admin.classes c
        join school_admin.academic_years y on (y.school_id,y.campus_id,y.id)=(c.school_id,c.campus_id,c.year_id)
        where c.school_id=$1 and c.campus_id=$2 and c.archived_at is null and y.archived_at is null
          and $3::date between y.starts_on and y.ends_on order by c.name,c.id limit $4`,
      [actor.school_id, actor.campus_id, day.date, maxOfflineCatalogSize + 1],
    );
    if (classes.length > maxOfflineCatalogSize) {
      throw new HttpError(422, "CATALOG_TOO_LARGE", "The class catalog exceeds the offline limit.");
    }
    return catalogPullSchema.parse({ device, catalog: { date: day.date, timezone: day.timezone,
      working: day.working, override: day.override?.name ?? null, savedAt: Date.now(), classes } });
  });
}

export function pullChanges(actor:Actor,id:string,requested:string,snapshotAfter?:string) {
  requireSync();
  if(!cursorSchema.safeParse(requested).success) throw new HttpError(400,"INVALID_REQUEST","Invalid sync cursor.");
  return inScope(actor,async connection=>{
    const device=await verifiedDevice(connection,actor,id);
    // Return a reset rather than letting a foreign/future cursor hide changes.
    const {rows:[counter]}=await connection.query<{cursor:string;floor:string}>("select cursor::text,retained_through::text as floor from school_admin.school_change_counters where school_id=$1",[actor.school_id]);
    const high=counter?.cursor ?? "0";
    const reset=BigInt(requested)>BigInt(high)||BigInt(requested)<BigInt(counter?.floor??"0");
    const from=requested;
    if(!announcementsEnabled()||!permits(actor.role,"announcements")) {
      return pullSchema.parse({device,cursor:"0",more:false,reset:true,changes:[]});
    }
    if(reset||snapshotAfter){
      const watermark=reset?high:requested;
      const after=reset?null:snapshotAfter;
      const {rows}=await connection.query(
        `select $1::text as cursor,id as "entityId",version,
          jsonb_build_object('id',id,'title',title,'description',description,
           'expiresAt',to_char(expires_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'status','published') as notice
         from school_admin.announcements where status='published' and published_at<=now() and expires_at>now()
         and ($2::uuid is null or id>$2) order by id limit 101`,[watermark,after]);
      const changes=rows.slice(0,100);
      return pullSchema.parse({device,cursor:watermark,more:rows.length>100,reset,changes,
        ...(rows.length>100?{snapshotAfter:changes.at(-1)?.entityId}:{})});
    }
    const {rows}=await connection.query(
      `select c.cursor::text,c.entity_id as "entityId",c.version,
       case when a.status='published' and a.published_at<=now() and a.expires_at>now()
         then jsonb_build_object('id',a.id,'title',a.title,'description',a.description,
         'expiresAt',to_char(a.expires_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'status','published')
         else null end as notice
       from school_admin.sync_changes c left join school_admin.announcements a on a.id=c.entity_id
       where c.cursor>$1::bigint and c.cursor<=$2::bigint order by c.cursor limit 101`,[from,high]);
    const changes=rows.slice(0,100);
    return pullSchema.parse({device,cursor:rows.length>100?changes.at(-1)?.cursor:high,more:rows.length>100,reset,changes});
  });
}

export async function pushChanges(actor:Actor,deviceId:string,mutations:SyncMutation[],requestId:string):Promise<MutationResult[]> {
  requireSync();
  await deviceStatus(actor,deviceId);
  const results:MutationResult[]=[];
  for(const mutation of [...mutations].sort((a,b)=>a.sequence-b.sequence)) {
    try {
      const result=await inScope(actor,async connection=>{
        await verifiedDevice(connection,actor,deviceId);
        return withReceipt(connection,actor,"sync.push",mutation.mutationId,{deviceId,mutation},async()=>{
          if(mutation.prerequisites.includes(mutation.mutationId))throw new HttpError(400,"INVALID_REQUEST","Invalid prerequisite.");
          if(mutation.prerequisites.length){
            const {rows:[row]}=await connection.query<{count:number}>("select count(*)::int as count from school_admin.operation_receipts where member_id=$1 and operation='sync.push' and idempotency_key=any($2::uuid[]) and outcome is not null",[actor.member_id,mutation.prerequisites]);
            if(row.count!==new Set(mutation.prerequisites).size)throw new HttpError(424,"DEPENDENCY","Prerequisites have not posted.");
          }
          // Only safe campus drafts are authorized here. Final publication is never replayed offline.
          const notice=await writeNoticeInScope(connection,actor,{action:"create",...mutation.payload,audience:{type:"campus",campusId:actor.campus_id}},randomUUID(),requestId);
          return {noticeId:notice.id};
        });
      });
      results.push({mutationId:mutation.mutationId,state:"acknowledged",outcome:result});
    }catch(error){
      if(!(error instanceof HttpError))throw error;
      const state=error.status===409?"conflict":error.status===401?"needs-auth":error.status===403||error.status===404?"forbidden":error.status>=500?"retry":"blocked";
      results.push({mutationId:mutation.mutationId,state});
    }
  }
  return results;
}
