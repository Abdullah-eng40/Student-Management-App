"use client";
import { useState,type FormEvent } from "react";
import { queueNoticeDraft } from "@/lib/offline/store";
import type { WorkspaceScope } from "@/lib/offline/contracts";
import type { Locale } from "@/lib/i18n/routing";
import { offlineCopy } from "@/lib/i18n/offline";
export function OfflineDraft({scope,locale}:{scope:WorkspaceScope;locale:Locale}){
  const copy=offlineCopy[locale];
  const [busy,setBusy]=useState(false);
  const [saved,setSaved]=useState(false);
  const [error,setError]=useState(false);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setSaved(false);setError(false);
    const form=event.currentTarget,values=new FormData(form);
    try{
      await queueNoticeDraft(scope,{title:values.get("title"),description:values.get("description"),expiresAt:new Date(String(values.get("expiry"))).toISOString()});
      setSaved(true);form.reset();
    }catch{setError(true);}
    finally{setBusy(false);}
  }
  return <details><summary>{copy.draft}</summary>
    <form onSubmit={submit} className="admissions-flow">
      <label>{copy.draftTitle}<input name="title" required maxLength={150} dir="auto"/></label>
      <label>{copy.draftBody}<textarea name="description" required maxLength={5000} dir="auto"/></label>
      <label>{copy.draftExpiry}<input name="expiry" type="datetime-local" required/></label>
      <button className="admissions-button" type="submit" disabled={busy}>{busy?copy.busy:copy.saveDraft}</button>
      {saved&&<p role="status">{copy.draftSaved}</p>}{error&&<p role="alert">{copy.unavailable}</p>}
    </form>
  </details>;
}
