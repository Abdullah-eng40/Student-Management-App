"use client";
import { useEffect,useState,useSyncExternalStore } from "react";
import type { Locale } from "@/lib/i18n/routing";
import { offlineCopy } from "@/lib/i18n/offline";
import type { WorkspaceScope } from "@/lib/offline/contracts";
import { unlocked } from "@/lib/offline/store";
import { DevicePanel } from "./device-panel";
import { useVault } from "./use-vault";
import { OfflineDraft } from "./offline-draft";
import { OfflineRoster } from "./roster";
import { CachedClassCalendar } from "./catalog-cache";
function subscribe(fn:()=>void){
  window.addEventListener("online",fn);window.addEventListener("offline",fn);
  return()=>{window.removeEventListener("online",fn);window.removeEventListener("offline",fn);};
}
export function TrustedNoticeCache({scope,locale,showRoster=false}:{scope:WorkspaceScope;locale:Locale;showRoster?:boolean}){
  const online=useSyncExternalStore(subscribe,()=>navigator.onLine,()=>true);
  const {status,refresh}=useVault(scope);
  const [now,setNow]=useState<number|null>(null);
  const copy=offlineCopy[locale];
  useEffect(()=>{
    const timer=window.setInterval(()=>{setNow(Date.now());if(!navigator.onLine)void refresh(false);},1_000);
    return()=>window.clearInterval(timer);
  },[refresh]);
  return <>
    <DevicePanel scope={scope} locale={locale} compact/>
    {!online&&unlocked(scope)&&["owner","approver","registrar"].includes(scope.role)&&<OfflineDraft scope={scope} locale={locale}/>}
    {!online&&status&&unlocked(scope)&&now!==null&&now<status.expiresAt&&<>
      <p role="status">{copy.offline}</p>
      <ul className="admissions-list">{status.notices.filter(n=>Date.parse(n.expiresAt)>now).map(n=><li key={n.id}>
        <h3><bdi>{n.title}</bdi></h3><p dir="auto">{n.description}</p>
      </li>)}</ul>
      {showRoster&&status.roster&&<OfflineRoster roster={status.roster} locale={locale}/>}
      {showRoster&&status.catalog&&<CachedClassCalendar catalog={status.catalog} locale={locale}/>}
    </>}
  </>;
}
