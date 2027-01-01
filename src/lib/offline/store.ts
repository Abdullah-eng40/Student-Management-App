import Dexie, { type Table } from "dexie";
import { z } from "zod";
import { createVault, decryptValue, encryptValue, leaseValid, unlockVault, type Ciphertext, type VaultEnvelope } from "./crypto";
import { cursorSchema, deviceSchema, noticeProjection, pullSchema, sameWorkspace, workspaceKey, type CachedNotice, type TrustedDevice, type WorkspaceScope } from "./contracts";

const dataSchema=z.object({
  device:deviceSchema,
  lastSeen:z.number().int(),
  lastSynced:z.number().int().nullable(),
  cursor:cursorSchema,
  notices:z.array(noticeProjection),
  paused:z.boolean(),
});
type Projection=z.infer<typeof dataSchema>;
type VaultRow={workspace:string; scope:TrustedDevice["scope"]; envelope:VaultEnvelope; sealed:Ciphertext; revoked:boolean};
class OfflineDatabase extends Dexie {
  vaults!:Table<VaultRow,string>;
  constructor(){super("school-admin-offline-v1");this.version(1).stores({vaults:"workspace"});}
}
let db:OfflineDatabase|undefined;
function database(){return db??=new OfflineDatabase();}
let active:{workspace:string;key:CryptoKey}|null=null;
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
async function exclusive<T>(workspace:WorkspaceScope,work:()=>Promise<T>):Promise<T>{
  if(!navigator.locks)throw new Error("This browser does not support safe offline synchronization.");
  return navigator.locks.request("school-admin-offline:"+workspaceKey(workspace),work);
}
async function api(path:string,body?:object){
  let response:Response;
  try { response=await fetch(path,{cache:"no-store",signal:AbortSignal.timeout(8_000),
    ...(body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})}); }
  catch { throw new SyncRequestError(0); }
  if(!response.ok)throw new SyncRequestError(response.status);
  const parsed=z.object({data:z.unknown()}).parse(await response.json());
  return parsed.data;
}
class SyncRequestError extends Error{
  constructor(readonly status:number){super("The server could not confirm this device.");}
}
function verifyClock(device:TrustedDevice){
  if(Math.abs(Date.now()-device.serverTime)>60_000)throw new Error("Correct the device clock before using offline data.");
}
export async function vaultExists(workspace:WorkspaceScope){
  return Boolean(await database().vaults.get(workspaceKey(workspace)));
}
async function projection(row:VaultRow,key:CryptoKey){
  if(row.revoked)throw new Error("Device trust was revoked.");
  const data=dataSchema.parse(await decryptValue(key,row.sealed,row.scope,"projection"));
  if(!sameWorkspace(row.scope,data.device.scope)||row.scope.deviceId!==data.device.scope.deviceId
     ||!leaseValid(data.device.lease,Date.now(),data.lastSeen))throw new Error("Offline lease expired or the device clock changed.");
  return data;
}
async function save(row:VaultRow,key:CryptoKey,data:Projection){
  const sealed=await encryptValue(key,data,row.scope,"projection");
  await database().vaults.put({...row,sealed});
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
      const data:Projection={device,lastSeen:Date.now(),lastSynced:null,cursor:"0",notices:[],paused:false};
      const sealed=await encryptValue(key,data,scope,"projection");
      await database().vaults.add({workspace:workspaceId,scope,envelope,sealed,revoked:false});
    }catch(error){
      // Best effort revoke an unused grant; never claim local enrollment succeeded.
      try{await api("/api/v1/devices/revoke",{deviceId});}catch{ /* grant expires automatically */ }
      throw error;
    }
    lockVault(true);active={workspace:workspaceId,key};notify();
    if(navigator.storage?.persist)void navigator.storage.persist().catch(()=>false);
  });
}
export async function unlockPartition(workspace:WorkspaceScope,passphrase:string){
  return exclusive(workspace,async()=>{
    const row=await database().vaults.get(workspaceKey(workspace));
    if(!row||!sameWorkspace(row.scope,workspace))throw new Error("No trusted device in this workspace.");
    const key=await unlockVault(passphrase,row.envelope,row.scope);
    const data=await projection(row,key);
    if(navigator.onLine){
      const status=deviceSchema.parse(await api("/api/v1/sync/status?deviceId="+row.scope.deviceId));
      if(!sameWorkspace(status.scope,workspace)||status.scope.deviceId!==row.scope.deviceId)throw new Error("The active workspace changed.");
      verifyClock(status);
    }
    await save(row,key,{...data,lastSeen:Date.now()});
    lockVault(true);active={workspace:row.workspace,key};notify();
  });
}
async function withUnlocked<T>(workspace:WorkspaceScope,work:(row:VaultRow,key:CryptoKey,data:Projection,epoch:number)=>Promise<T>){
  return exclusive(workspace,async()=>{
    const current=active,epoch=generation;
    if(!current||current.workspace!==workspaceKey(workspace))throw new Error("Offline vault locked.");
    const row=await database().vaults.get(current.workspace);
    if(!row)throw new Error("Offline storage is missing.");
    try{const data=await projection(row,current.key);return await work(row,current.key,data,epoch);}
    catch(error){if(error instanceof SyncRequestError&&[401,403,404].includes(error.status)){
      await database().vaults.put({...row,revoked:true});lockVault(true);
    }else if(!(error instanceof SyncRequestError))lockVault();
    throw error;}
  });
}
export type VaultStatus={notices:CachedNotice[];lastSynced:number|null;expiresAt:number;paused:boolean};
function status(data:Projection):VaultStatus{
  return {notices:data.notices.filter(n=>Date.parse(n.expiresAt)>Date.now()),lastSynced:data.lastSynced,
    expiresAt:data.device.lease.expiresAt,paused:data.paused};
}
export function readProjection(workspace:WorkspaceScope){
  return withUnlocked(workspace,async(row,key,data,epoch)=>{
    if(epoch!==generation)throw new Error("Offline vault locked.");
    await save(row,key,{...data,lastSeen:Date.now()});
    if(epoch!==generation)throw new Error("Offline vault locked.");
    return status(data);
  });
}
export function syncProjection(workspace:WorkspaceScope){
  return withUnlocked(workspace,async(row,key,data,epoch)=>{
    if(data.paused||!navigator.onLine)return status(data);
    // One bounded pull cycle. Persist each ordered page atomically before advancing.
    let next=data;
    for(let count=0;count<10;count++){
      const page=pullSchema.parse(await api("/api/v1/sync/pull?deviceId="+row.scope.deviceId+"&cursor="+next.cursor));
      if(epoch!==generation||!sameWorkspace(page.device.scope,workspace)||page.device.scope.deviceId!==row.scope.deviceId)throw new Error("Device scope changed.");
      verifyClock(page.device);
      const byId=new Map((page.reset?[]:next.notices).map(n=>[n.id,n]));
      for(const change of page.changes){if(change.notice)byId.set(change.entityId,change.notice);else byId.delete(change.entityId);}
      const now=Date.now();
      next={...next,device:page.device,cursor:page.cursor,lastSeen:now,lastSynced:page.more?next.lastSynced:now,
        notices:[...byId.values()].filter(n=>Date.parse(n.expiresAt)>now)};
      await save(row,key,next);
      if(epoch!==generation)throw new Error("Offline vault locked.");
      if(!page.more)break;
    }
    notify();return status(next);
  });
}
export function pauseProjection(workspace:WorkspaceScope,paused:boolean){
  return withUnlocked(workspace,async(row,key,data)=>{
    await save(row,key,{...data,paused,lastSeen:Date.now()});notify();return status({...data,paused});
  });
}
export async function revokePartition(workspace:WorkspaceScope){
  return exclusive(workspace,async()=>{
    const row=await database().vaults.get(workspaceKey(workspace));
    if(!row)return;
    await api("/api/v1/devices/revoke",{deviceId:row.scope.deviceId});
    // This slice supports read-only notice metadata. No queued writes are deleted.
    await database().vaults.delete(row.workspace);lockVault(true);
  });
}
