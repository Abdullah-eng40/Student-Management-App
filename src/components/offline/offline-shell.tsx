"use client";
import { useEffect,useState,useSyncExternalStore } from "react";
import type { Locale } from "@/lib/i18n/routing";
import { offlineCopy } from "@/lib/i18n/offline";
import type { WorkspaceScope } from "@/lib/offline/contracts";
import { lastOfflineWorkspace,lockVault } from "@/lib/offline/store";
import { TrustedNoticeCache } from "./trusted-notice-cache";
function subscribe(fn:()=>void){
 window.addEventListener("online",fn);window.addEventListener("offline",fn);
 return()=>{window.removeEventListener("online",fn);window.removeEventListener("offline",fn);};
}
export function OfflineShell({locale}:{locale:Locale}){
 const online=useSyncExternalStore(subscribe,()=>navigator.onLine,()=>true);
 const [scope,setScope]=useState<WorkspaceScope|null>(null);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
  if(online){lockVault();return;}
  let disposed=false;
  void lastOfflineWorkspace().then(value=>{if(!disposed)setScope(value);},()=>{if(!disposed)setFailed(true);});
  return()=>{disposed=true;};
 },[online]);
 return online?<a href={`/${locale}/settings/sync`}>{offlineCopy[locale].title}</a>:<>
   {scope?<TrustedNoticeCache scope={scope} locale={locale} showRoster/>:<p>{offlineCopy[locale].noticeUnlock}</p>}
   {failed&&<p role="alert">{offlineCopy[locale].unavailable}</p>}
 </>;
}
