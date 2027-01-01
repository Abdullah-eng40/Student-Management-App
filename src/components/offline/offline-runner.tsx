"use client";
import { useEffect } from "react";
import { activeOfflineWorkspace,syncProjection } from "@/lib/offline/store";

export function OfflineRunner(){
 useEffect(()=>{
  let running=false;
  async function sync(){
   const scope=activeOfflineWorkspace();
   if(!scope||!navigator.onLine||document.visibilityState==="hidden"||running)return;
   running=true;
   try{await syncProjection(scope);}
   catch{ /* The persisted queue and diagnostics retain errors for review. */ }
   finally{running=false;}
  }
  const trigger=()=>void sync();
  const timer=window.setInterval(trigger,30_000);
  window.addEventListener("online",trigger);
  window.addEventListener("focus",trigger);
  document.addEventListener("visibilitychange",trigger);
  trigger();
  return()=>{
   window.clearInterval(timer);window.removeEventListener("online",trigger);window.removeEventListener("focus",trigger);
   document.removeEventListener("visibilitychange",trigger);
  };
 },[]);
 return null;
}
