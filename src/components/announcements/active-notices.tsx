"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { z } from "zod";
import { noticeCopy } from "@/lib/i18n/announcements";
import type { Locale } from "@/lib/i18n/routing";
import type { Notice } from "@/lib/server/announcements";
import type { WorkspaceScope } from "@/lib/offline/contracts";
import { TrustedNoticeCache } from "@/components/offline/trusted-notice-cache";

const feedSchema=z.object({data:z.array(z.object({
  id:z.uuid(),title:z.string(),description:z.string(),expiresAt:z.iso.datetime({offset:true}),status:z.literal("published"),
})).max(25)});
type FeedItem=z.infer<typeof feedSchema>["data"][number];
type Reconciled={source:Notice[];items:FeedItem[];unavailable:boolean};

function subscribe(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

export function ActiveNotices({ locale, initial, offlineScope }: { locale: Locale; initial: Notice[]; offlineScope?:WorkspaceScope }) {
  const copy = noticeCopy[locale];
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  const [now, setNow] = useState<number | null>(null);
  const [reconciled,setReconciled]=useState<Reconciled|null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(()=>{
    if(!online) return;
    let disposed=false;
    let running=false;
    let pending=false;
    let controller:AbortController|null=null;
    async function refresh(){
      if(disposed||document.visibilityState==="hidden") return;
      if(running){pending=true;return;}
      running=true;
      controller=new AbortController();
      const timeout=window.setTimeout(()=>controller?.abort(),8_000);
      try{
        const response=await fetch("/api/v1/announcements?view=active",{cache:"no-store",signal:controller.signal});
        if(!response.ok) throw new Error("Active feed unavailable");
        const result=feedSchema.parse(await response.json());
        if(!disposed) setReconciled({source:initial,items:result.data,unavailable:false});
      }catch{
        // Do not expose a stale private feed when the server cannot confirm authorization.
        if(!disposed) setReconciled({source:initial,items:[],unavailable:true});
      }finally{
        window.clearTimeout(timeout);
        running=false;
        if(pending&&!disposed){pending=false;void refresh();}
      }
    }
    const onFocus=()=>void refresh();
    const onOffline=()=>setReconciled({source:initial,items:[],unavailable:true});
    window.addEventListener("offline",onOffline);
    window.addEventListener("focus",onFocus);
    document.addEventListener("visibilitychange",onFocus);
    const timer=window.setInterval(onFocus,10_000);
    void refresh();
    return ()=>{
      disposed=true;
      controller?.abort();
      window.clearInterval(timer);
      window.removeEventListener("offline",onOffline);
      window.removeEventListener("focus",onFocus);
      document.removeEventListener("visibilitychange",onFocus);
    };
  },[online,initial]);

  const current=reconciled?.source===initial?reconciled:null;
  const items=current?.items??initial;
  const active = now === null ? items : items.filter(notice => Date.parse(notice.expiresAt) > now);

  return <section aria-labelledby="active-notices" className="notice-group">
    <h2 id="active-notices">{copy.active}</h2>
    {offlineScope&&<TrustedNoticeCache scope={offlineScope} locale={locale}/>}
    {!online ? (!offlineScope&&<p role="status">{copy.offline}</p>) : current?.unavailable ? <p role="status">{copy.loadError}</p>
      : active.length === 0 ? <p>{copy.emptyActive}</p> :
      <ul className="admissions-list">{active.map(notice => <li key={notice.id}>
        <h3><Link className="admissions-link" href={`/${locale}/announcements/${notice.id}`}><bdi>{notice.title}</bdi></Link></h3>
        <p dir="auto">{notice.description}</p>
      </li>)}</ul>}
  </section>;
}
