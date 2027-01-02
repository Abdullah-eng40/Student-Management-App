import Dexie, { type Table } from "dexie";
import { z } from "zod";
import { createVault, decryptValue, encryptValue, leaseValid, unlockVault, type Ciphertext, type VaultEnvelope } from "./crypto";
import { catalogProjection, catalogPullSchema, type CachedCatalog, cursorSchema, deviceSchema, noticeProjection, pullSchema, rosterProjection, rosterPullSchema, sameWorkspace, workspaceKey, draftPayload,mutationResultSchema,type CachedNotice,type CachedRoster,type TrustedDevice,type WorkspaceScope } from "./contracts";
import { eligible,outboxEntrySchema,pendingCount,transition,type OutboxEntry } from "./queue";

const dataSchema=z.object({
  device:deviceSchema,
  lastSeen:z.number().int(),
  lastSynced:z.number().int().nullable(),
  cursor:cursorSchema,
  snapshotAfter:z.uuid().optional(),
  notices:z.array(noticeProjection),
  roster:rosterProjection.optional(),
  catalog:catalogProjection.optional(),
  paused:z.boolean(),
  outbox:z.array(outboxEntrySchema).default([]),
});
type Projection=z.infer<typeof dataSchema>;
type VaultRow={workspace:string; scope:TrustedDevice["scope"]; envelope:VaultEnvelope; sealed:Ciphertext; revoked:boolean; hasPending?:boolean; requiresAuth?:boolean};
class OfflineDatabase extends Dexie {
  vaults!:Table<VaultRow,string>;
  meta!:Table<{key:string;workspace:string},string>;
  constructor(){super("school-admin-offline-v1");this.version(1).stores({vaults:"workspace"});this.version(2).stores({vaults:"workspace",meta:"key"});}
}
let db:OfflineDatabase|undefined;
function database(){return db??=new OfflineDatabase();}
let active:{workspace:string;scope:WorkspaceScope;key:CryptoKey}|null=null;
let generation=0;
const listeners=new Set<()=>void>();
let channel:BroadcastChannel|undefined;
function broadcast(){
  if(typeof BroadcastChannel==="undefined")return;
  channel??=new BroadcastChannel("school-admin-offline-lock");
  channel.onmessage=()=>{active=null;generation++;notify();};
}
function notify(){listeners.forEach(fn=>fn());}
export function subscribeVault(fn:()=>void){listeners.add(fn);broadcast();return()=>{listeners.delete(fn);};}
export function lockVault(allTabs=false){
  active=null;generation++;notify();
  if(allTabs){broadcast();channel?.postMessage("lock");}
}
export function unlocked(workspace:WorkspaceScope){return active?.workspace===workspaceKey(workspace);}
export function activeOfflineWorkspace(){return active?.scope??null;}
export async function leaveOfflineWorkspace(){
  lockVault(true);
  await database().meta.delete("lastWorkspace");
}
export async function lastOfflineWorkspace():Promise<WorkspaceScope|null>{
  const last=await database().meta.get("lastWorkspace");
  const row=last?await database().vaults.get(last.workspace):undefined;
  return row&&!row.revoked&&!row.requiresAuth?row.scope:null;
}
async function registerShell(){
  if("serviceWorker" in navigator)try{await navigator.serviceWorker.register("/offline-shell.js",{scope:"/"});}catch{ /* Menu remains available online; cold reopen is not guaranteed. */ }
}
async function exclusive<T>(workspace:WorkspaceScope,work:()=>Promise<T>):Promise<T>{
  if(!navigator.locks)throw new Error("This browser does not support safe offline synchronization.");
  return navigator.locks.request("school-admin-offline:"+workspaceKey(workspace),work);
}
async function api(path:string,body?:object){
  let response:Response;
  const signal=AbortSignal.timeout(8_000);
  try { response=await fetch(path,{cache:"no-store",signal,
    ...(body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})}); }
  catch { throw new SyncRequestError(0); }
  if(!response.ok){
    const payload=z.object({error:z.object({code:z.string()})}).safeParse(await response.json().catch(()=>null));
    throw new SyncRequestError(response.status,payload.data?.error.code);
  }
  let payload:unknown;
  try { payload=await response.json(); }
  catch(error){
    // A disconnect or timeout can occur after response headers were received.
    // Keep the previous authorized projection; malformed JSON/schema still fails closed.
    if(signal.aborted||error instanceof TypeError||
       (error instanceof DOMException&&["AbortError","TimeoutError","NetworkError"].includes(error.name)))throw new SyncRequestError(0);
    throw error;
  }
  const parsed=z.object({data:z.unknown()}).parse(payload);
  return parsed.data;
}
class SyncRequestError extends Error{
  constructor(readonly status:number,readonly code?:string){super("The server could not confirm this device or request.");}
}
function verifyClock(device:TrustedDevice){
  if(Math.abs(Date.now()-device.serverTime)>60_000)throw new Error("Correct the device clock before using offline data.");
}
export async function vaultExists(workspace:WorkspaceScope){
  const key=workspaceKey(workspace);
  if(navigator.onLine){
    const last=await database().meta.get("lastWorkspace");
    if(last&&last.workspace!==key)await leaveOfflineWorkspace();
  }
  return Boolean(await database().vaults.get(key));
}
async function projection(row:VaultRow,key:CryptoKey,onlineRecheck=false){
  if(row.revoked)throw new Error("Device trust was revoked.");
  const data=dataSchema.parse(await decryptValue(key,row.sealed,row.scope,"projection"));
  if(!sameWorkspace(row.scope,data.device.scope)||row.scope.deviceId!==data.device.scope.deviceId
     ||(!onlineRecheck&&(row.requiresAuth||!leaseValid(data.device.lease,Date.now(),data.lastSeen))))throw new Error("Offline lease expired or the device clock changed.");
  return data;
}
class OfflineStorageError extends Error {}
async function save(row:VaultRow,key:CryptoKey,data:Projection){
  const sealed=await encryptValue(key,data,row.scope,"projection");
  try{await database().vaults.put({...row,sealed,hasPending:pendingCount(data.outbox)>0});}
  catch{throw new OfflineStorageError("Local storage could not save this change.");}
}
export async function enrollVault(workspace:WorkspaceScope,passphrase:string){
  return exclusive(workspace,async()=>{
    const workspaceId=workspaceKey(workspace);
    if(await database().vaults.get(workspaceId))throw new Error("Unlock or revoke the existing device first.");
    const deviceId=crypto.randomUUID();
    // Generate and wrap the key before allocating a server device grant.
    const scope={...workspace,deviceId};
    const {envelope,key}=await createVault(passphrase,scope);
    const device=deviceSchema.parse(await api("/api/v1/sync/status",{deviceId,personal:true}));
    if(!sameWorkspace(device.scope,workspace)||device.scope.deviceId!==deviceId)throw new Error("The active workspace changed.");
    try{
      verifyClock(device);
      const data:Projection={device,lastSeen:Date.now(),lastSynced:null,cursor:"0",notices:[],paused:false,outbox:[]};
      const sealed=await encryptValue(key,data,scope,"projection");
      const storage=database();
      await storage.transaction("rw",storage.vaults,storage.meta,async()=>{
        await storage.vaults.add({workspace:workspaceId,scope,envelope,sealed,revoked:false});
        await storage.meta.put({key:"lastWorkspace",workspace:workspaceId});
      });
    }catch(error){
      // Best effort revoke an unused grant; never claim local enrollment succeeded.
      try{await api("/api/v1/devices/revoke",{deviceId});}catch{ /* grant expires automatically */ }
      throw error;
    }
    lockVault(true);active={workspace:workspaceId,scope:workspace,key};notify();
    if(navigator.storage?.persist)void navigator.storage.persist().catch(()=>false);
    void registerShell();
  });
}
export async function unlockPartition(workspace:WorkspaceScope,passphrase:string){
  return exclusive(workspace,async()=>{
    const row=await database().vaults.get(workspaceKey(workspace));
    if(!row||!sameWorkspace(row.scope,workspace))throw new Error("No trusted device in this workspace.");
    const key=await unlockVault(passphrase,row.envelope,row.scope);
    const online=navigator.onLine;
    let data=await projection(row,key,online);
    if(online){
      try{
        const status=deviceSchema.parse(await api("/api/v1/sync/status",{deviceId:row.scope.deviceId,personal:true}));
        if(!sameWorkspace(status.scope,workspace)||status.scope.deviceId!==row.scope.deviceId)throw new Error("The active workspace changed.");
        verifyClock(status);data={...data,device:status};
      }catch(error){
        if(error instanceof SyncRequestError&&[401,403,404,409].includes(error.status)){
          await database().vaults.put({...row,requiresAuth:true,revoked:error.status===409||error.status===403||error.status===404});
          await leaveOfflineWorkspace();
        }
        throw error;
      }
      await database().meta.put({key:"lastWorkspace",workspace:row.workspace});
      void registerShell();
    }
    await save({...row,requiresAuth:false},key,{...data,lastSeen:Date.now()});
    lockVault(true);active={workspace:row.workspace,scope:workspace,key};notify();
  });
}
async function withUnlocked<T>(workspace:WorkspaceScope,work:(row:VaultRow,key:CryptoKey,data:Projection,epoch:number)=>Promise<T>){
  return exclusive(workspace,async()=>{
    const current=active,epoch=generation;
    if(!current||current.workspace!==workspaceKey(workspace))throw new Error("Offline vault locked.");
    const row=await database().vaults.get(current.workspace);
    if(!row)throw new Error("Offline storage is missing.");
    try{const data=await projection(row,current.key);return await work(row,current.key,data,epoch);}
    catch(error){if(error instanceof SyncRequestError&&[401,403,404,409].includes(error.status)){
      await database().vaults.put({...row,requiresAuth:true,revoked:error.status===403||error.status===404});
      await leaveOfflineWorkspace();
    }else if(!(error instanceof SyncRequestError)&&!(error instanceof OfflineStorageError))lockVault();
    throw error;}
  });
}
export type VaultStatus={notices:CachedNotice[];roster?:CachedRoster;catalog?:CachedCatalog;lastSynced:number|null;expiresAt:number;paused:boolean;pending:number;history:OutboxEntry[]};
function status(data:Projection):VaultStatus{
  return {notices:data.snapshotAfter||!data.lastSynced?[]:data.notices.filter(n=>Date.parse(n.expiresAt)>Date.now()),roster:data.roster,catalog:data.catalog,lastSynced:data.lastSynced,
    expiresAt:data.device.lease.expiresAt,paused:data.paused,pending:pendingCount(data.outbox),history:data.outbox.slice(-100)};
}
export function readProjection(workspace:WorkspaceScope){
  return withUnlocked(workspace,async(row,key,data,epoch)=>{
    if(epoch!==generation)throw new Error("Offline vault locked.");
    await save(row,key,{...data,lastSeen:Date.now()});
    if(epoch!==generation)throw new Error("Offline vault locked.");
    return status(data);
  });
}

export function saveOfflineRoster(workspace: WorkspaceScope, classId: string) {
  const selected = z.uuid().parse(classId);
  return withUnlocked(workspace, async (row,key,data,epoch) => {
    const query = new URLSearchParams({ projection: "roster", deviceId: row.scope.deviceId, classId: selected });
    let result: z.infer<typeof rosterPullSchema>;
    try {
      result = rosterPullSchema.parse(await api(`/api/v1/sync/pull?${query}`));
    } catch (error) {
      // A class can close while the device remains trusted. Discard that snapshot without locking the other projections.
      if (!(error instanceof SyncRequestError) || error.code !== "ROSTER_UNAVAILABLE") throw error;
      if (data.roster?.classId === selected && epoch === generation) {
        await save(row,key,{ ...data, roster: undefined, lastSeen: Date.now() });
        notify();
      }
      throw new SyncRequestError(422, error.code);
    }
    if (epoch !== generation || !sameWorkspace(result.device.scope, workspace)
      || result.device.scope.deviceId !== row.scope.deviceId || result.roster.classId !== selected) {
      throw new Error("Device or class scope changed.");
    }
    verifyClock(result.device);
    const next = { ...data, device: result.device, roster: result.roster, lastSeen: Date.now() };
    await save(row,key,next);
    if (epoch !== generation) throw new Error("Offline vault locked.");
    notify();
    return status(next);
  });
}

export function saveOfflineCatalog(workspace: WorkspaceScope, date: string) {
  const schoolDate = z.iso.date().parse(date);
  return withUnlocked(workspace, async (row,key,data,epoch) => {
    const query = new URLSearchParams({ projection: "catalog", deviceId: row.scope.deviceId, date: schoolDate });
    let result: z.infer<typeof catalogPullSchema>;
    try {
      result = catalogPullSchema.parse(await api(`/api/v1/sync/pull?${query}`));
    } catch (error) {
      if (error instanceof SyncRequestError && error.code === "CATALOG_UNAVAILABLE" && data.catalog && epoch === generation) {
        await save(row,key,{ ...data, catalog: undefined, lastSeen: Date.now() });
        notify();
      }
      throw error;
    }
    if (epoch !== generation || !sameWorkspace(result.device.scope, workspace)
      || result.device.scope.deviceId !== row.scope.deviceId || result.catalog.date !== schoolDate) {
      throw new Error("Device or catalog scope changed.");
    }
    verifyClock(result.device);
    const next = { ...data, device: result.device, catalog: result.catalog, lastSeen: Date.now() };
    await save(row,key,next);
    if (epoch !== generation) throw new Error("Offline vault locked.");
    notify();
    return status(next);
  });
}

export function syncProjection(workspace:WorkspaceScope){
  return withUnlocked(workspace,async(row,key,data,epoch)=>{
    if(data.paused||!navigator.onLine)return status(data);
    // One bounded pull cycle. Persist each ordered page atomically before advancing.
    let next=data;
    for(let count=0;count<10;count++){
      const wasSnapshot=Boolean(next.snapshotAfter);
      const page=pullSchema.parse(await api("/api/v1/sync/pull?deviceId="+row.scope.deviceId+"&cursor="+next.cursor+(next.snapshotAfter?"&snapshotAfter="+next.snapshotAfter:"")));
      if(epoch!==generation||!sameWorkspace(page.device.scope,workspace)||page.device.scope.deviceId!==row.scope.deviceId)throw new Error("Device scope changed.");
      // A completed response can arrive after connectivity changed; preserve the last
      // committed projection instead of treating that stale server time as clock skew.
      // Locally expired or rolled-back leases are still denied by readProjection.
      if(!navigator.onLine)return status(next);
      verifyClock(page.device);
      const byId=new Map((page.reset?[]:next.notices).map(n=>[n.id,n]));
      for(const change of page.changes){if(change.notice)byId.set(change.entityId,change.notice);else byId.delete(change.entityId);}
      const now=Date.now();
      const catchup=(page.reset||wasSnapshot)&&!page.more&&(page.cursor!=="0"||page.changes.length>0);
      next={...next,device:page.device,cursor:page.cursor,snapshotAfter:page.snapshotAfter,lastSeen:now,
        lastSynced:page.reset?null:page.more||catchup?next.lastSynced:now,
        notices:[...byId.values()].filter(n=>Date.parse(n.expiresAt)>now)};
      await save(row,key,next);
      if(epoch!==generation)throw new Error("Offline vault locked.");
      if(!page.more&&!catchup)break;
    }
    const ready=eligible(next.outbox,Date.now());
    if(ready.length){
      const ids=new Set(ready.map(entry=>entry.mutation.mutationId));
      next={...next,outbox:next.outbox.map(entry=>ids.has(entry.mutation.mutationId)?{...entry,state:"syncing"}:entry)};
      await save(row,key,next);
      try{
        const results=z.array(mutationResultSchema).parse(await api("/api/v1/sync/push",{deviceId:row.scope.deviceId,mutations:ready.map(entry=>entry.mutation)}));
        if(results.length!==ready.length||new Set(results.map(r=>r.mutationId)).size!==ready.length||results.some(r=>!ids.has(r.mutationId)))throw new Error("Invalid replay response.");
        if(epoch!==generation)throw new Error("Offline vault locked.");
        const byId=new Map(results.map(result=>[result.mutationId,result]));
        next={...next,outbox:next.outbox.map(entry=>{
          const result=byId.get(entry.mutation.mutationId);
          return result?transition(entry,result,Date.now()):entry;
        })};
      }catch(error){
        if(error instanceof SyncRequestError&&[401,403,404,409].includes(error.status))throw error;
        next={...next,outbox:next.outbox.map(entry=>ids.has(entry.mutation.mutationId)
          ?transition(entry,{mutationId:entry.mutation.mutationId,state:error instanceof SyncRequestError&&error.status===400?"blocked":"retry"},Date.now()):entry)};
      }
      if(epoch!==generation)throw new Error("Offline vault locked.");
      await save(row,key,next);
    }
    notify();return status(next);
  });
}
export function pauseProjection(workspace:WorkspaceScope,paused:boolean){
  return withUnlocked(workspace,async(row,key,data)=>{
    await save(row,key,{...data,paused,lastSeen:Date.now()});notify();return status({...data,paused});
  });
}
export function queueNoticeDraft(workspace:WorkspaceScope,input:unknown){
  if(!["owner","approver","registrar"].includes(workspace.role))throw new Error("Notice draft access is not available.");
  const payload=draftPayload.parse(input);
  if(Date.parse(payload.expiresAt)<=Date.now())throw new Error("Expiry must be in the future.");
  return withUnlocked(workspace,async(row,key,data,epoch)=>{
    if(data.outbox.length>=100&&pendingCount(data.outbox)>=100)throw new Error("Sync pending changes before saving more.");
    const sequence=Math.max(0,...data.outbox.map(e=>e.mutation.sequence))+1;
    const entry:OutboxEntry={mutation:{mutationId:crypto.randomUUID(),entityId:crypto.randomUUID(),operation:"notice.createDraft",baseVersion:0,
      sequence,prerequisites:[],payload},state:"queued",tries:0,nextAttemptAt:0,createdAt:Date.now()};
    const pending=data.outbox.filter(e=>e.state!=="acknowledged");
    const dependencies=new Set(pending.flatMap(e=>e.mutation.prerequisites));
    const retained=data.outbox.filter(e=>e.state==="acknowledged"&&dependencies.has(e.mutation.mutationId));
    const recent=data.outbox.filter(e=>e.state==="acknowledged"&&!dependencies.has(e.mutation.mutationId)).slice(-Math.max(1,99-pending.length-retained.length));
    const next={...data,outbox:[...retained,...recent,...pending,entry].sort((a,b)=>a.mutation.sequence-b.mutation.sequence),lastSeen:Date.now()};
    if(epoch!==generation)throw new Error("Offline vault locked.");
    await save(row,key,next);notify();return status(next);
  });
}
export async function hasPendingOfflineWork(workspace:WorkspaceScope){
  return Boolean((await database().vaults.get(workspaceKey(workspace)))?.hasPending);
}
export function retryOfflineWork(workspace:WorkspaceScope){
  return withUnlocked(workspace,async(row,key,data)=>{
    const next={...data,outbox:data.outbox.map(e=>["blocked","retry","needs-auth"].includes(e.state)?{...e,state:"queued" as const,nextAttemptAt:0}:e)};
    await save(row,key,next);notify();
  });
}
export async function revokePartition(workspace:WorkspaceScope){
  return exclusive(workspace,async()=>{
    const row=await database().vaults.get(workspaceKey(workspace));
    if(!row)return;
    if(row.hasPending&&!row.revoked)throw new Error("Sync or review pending changes before revoking.");
    await api("/api/v1/devices/revoke",{deviceId:row.scope.deviceId});
    if(row.hasPending){await database().vaults.put({...row,revoked:true});lockVault(true);return;}
    await database().vaults.delete(row.workspace);await leaveOfflineWorkspace();
  });
}
