"use client";
import { useSyncExternalStore,type ReactNode } from "react";
function subscribe(listener:()=>void){
  window.addEventListener("online",listener);window.addEventListener("offline",listener);
  return()=>{window.removeEventListener("online",listener);window.removeEventListener("offline",listener);};
}
export function OnlineOnly({children}:{children:ReactNode}){
  const online=useSyncExternalStore(subscribe,()=>navigator.onLine,()=>true);
  return online?children:null;
}
