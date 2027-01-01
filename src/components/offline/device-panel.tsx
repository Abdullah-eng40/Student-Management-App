"use client";
import { useState,type FormEvent } from "react";
import { offlineCopy,offlineRosterCopy } from "@/lib/i18n/offline";
import type { Locale } from "@/lib/i18n/routing";
import type { WorkspaceScope } from "@/lib/offline/contracts";
import { enrollVault,unlockPartition,lockVault,pauseProjection,revokePartition,retryOfflineWork,saveOfflineRoster } from "@/lib/offline/store";
import { useVault } from "./use-vault";

export function DevicePanel({scope,locale,compact=false,rosterClasses=[]}:{
  scope:WorkspaceScope;locale:Locale;compact?:boolean;rosterClasses?:{ id:string;label:string }[];
}){
  const copy=offlineCopy[locale];
  const rosterCopy=offlineRosterCopy[locale];
  const {exists,status,failed,refresh}=useVault(scope);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const [storage,setStorage]=useState<{usage:number;quota:number}|null>(null);
  async function run(action:()=>Promise<unknown>,sync=false){
    setBusy(true);setError(false);
    try{await action();await refresh(sync);}
    catch{setError(true);}
    finally{setBusy(false);}
  }
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=event.currentTarget;
    const passphrase=String(new FormData(form).get("passphrase")??"");
    form.reset();
    await run(()=>exists?unlockPartition(scope,passphrase):enrollVault(scope,passphrase),true);
  }
  function saveRoster(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const classId = new FormData(event.currentTarget).get("classId");
    if(typeof classId==="string" && classId)void run(()=>saveOfflineRoster(scope,classId));
  }
  if(compact&&!exists)return null;
  return <section className="admissions-flow" aria-label={copy.title}>
    {!compact&&<p>{copy.privateDevice}</p>}
    <p role="status">{status?copy.trusted:exists?copy.locked:copy.notEnrolled}</p>
    {!status&&<form className="admissions-controls" onSubmit={submit}>
      <label>{copy.passphrase}<input name="passphrase" type="password" minLength={12} maxLength={256} autoComplete="off" required/></label>
      <button className="admissions-button" disabled={busy} type="submit">{busy?copy.busy:exists?copy.unlock:copy.enroll}</button>
    </form>}
    {status&&<>
      <p>{status.lastSynced?copy.synced:copy.never}</p>
      {!compact&&<dl>
        <dt>{copy.lastSync}</dt><dd>{status.lastSynced?new Date(status.lastSynced).toLocaleString(locale):copy.never}</dd>
        <dt>{copy.lease}</dt><dd>{new Date(status.expiresAt).toLocaleString(locale)}</dd>
        <dt>{copy.pending}</dt><dd>{status.pending}</dd>
      </dl>}
      {!compact&&<div className="admissions-controls">
        <button onClick={()=>void run(()=>Promise.resolve(),true)} disabled={busy||status.paused}>{copy.sync}</button>
        <button onClick={()=>void run(()=>pauseProjection(scope,!status.paused),status.paused)} disabled={busy}>{status.paused?copy.resume:copy.pause}</button>
        <button onClick={()=>void run(()=>retryOfflineWork(scope),true)} disabled={busy||status.paused||!status.pending}>{copy.retry}</button>
        <button onClick={()=>{lockVault(true);void refresh();}}>{copy.lock}</button>
      </div>}
      {!compact&&status.history.length>0&&<section aria-label={copy.history}><h2>{copy.history}</h2><ul className="admissions-list">{status.history.map(entry=><li key={entry.mutation.mutationId}><bdi>{entry.mutation.payload.title}</bdi> <span>{entry.state}</span></li>)}</ul></section>}
      {rosterClasses.length>0&&<section className="admissions-flow" aria-label={rosterCopy.title}>
        <h2>{rosterCopy.title}</h2>
        {status.roster&&<p role="status">{rosterCopy.saved} <bdi>{status.roster.label}</bdi></p>}
        <p>{rosterCopy.replace}</p>
        <form className="admissions-controls" onSubmit={saveRoster}>
          <label>{rosterCopy.chooseClass}<select name="classId" defaultValue={status.roster?.classId??""} required>
            <option value="">{rosterCopy.selectClass}</option>
            {rosterClasses.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
          </select></label>
          <button type="submit" disabled={busy}>{rosterCopy.save}</button>
        </form>
      </section>}
    </>}
    {!compact&&exists&&<button disabled={busy} onClick={()=>void run(()=>revokePartition(scope))}>{copy.revoke}</button>}
    {!compact&&<div>
      <button onClick={()=>void navigator.storage?.estimate().then(value=>setStorage({usage:Math.round((value.usage??0)/1024),quota:Math.round((value.quota??0)/1024)}),()=>setStorage(null))}>{copy.storage}</button>
      <p>{storage===null?copy.storageUnknown:<bdi>{storage.usage} / {storage.quota} KiB</bdi>}</p>
    </div>}
    {(failed||error)&&<p role="alert">{copy.unavailable}</p>}
  </section>;
}
