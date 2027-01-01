import "server-only";
import type { PoolClient } from "pg";
import { audit } from "./admissions-data";
import { conflict, missingRecord } from "./admissions-api";
import { HttpError, inScope, type Actor } from "./database";
import { announcementsEnabled } from "./session";
import { permits } from "@/lib/tenancy-permissions";
import { cursorSchema, pullSchema, type TrustedDevice } from "@/lib/offline/contracts";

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
  if(row.revoked_at || row.role!==actor.role || row.expires_at.getTime()<=Date.now()) {
    throw new HttpError(403,"FORBIDDEN","Device trust expired or was revoked. Sign in and review the device.");
  }
  return describe(actor,row);
}
export function enrollDevice(actor:Actor,id:string,requestId:string) {
  requireSync();
  return inScope(actor,async connection=>{
    const {rows:[existing]}=await connection.query<DeviceRow>("select id,role,issued_at,expires_at,revoked_at from school_admin.sync_devices where id=$1 for update",[id]);
    if(existing) {
      if(existing.revoked_at || existing.role!==actor.role || existing.expires_at.getTime()<=Date.now()) conflict("That device grant cannot be reused.");
      return describe(actor,existing);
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
export function pullChanges(actor:Actor,id:string,requested:string) {
  requireSync();
  if(!cursorSchema.safeParse(requested).success) throw new HttpError(400,"INVALID_REQUEST","Invalid sync cursor.");
  return inScope(actor,async connection=>{
    const device=await verifiedDevice(connection,actor,id);
    // Return a reset rather than letting a foreign/future cursor hide changes.
    const {rows:[counter]}=await connection.query<{cursor:string}>("select cursor::text from school_admin.school_change_counters where school_id=$1",[actor.school_id]);
    const high=counter?.cursor ?? "0";
    const reset=BigInt(requested)>BigInt(high);
    const from=reset?"0":requested;
    if(!announcementsEnabled()||!permits(actor.role,"announcements")) {
      return pullSchema.parse({device,cursor:high,more:false,reset:true,changes:[]});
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
