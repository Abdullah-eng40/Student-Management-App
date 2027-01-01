"use client";
import { useCallback,useEffect,useState } from "react";
import type { WorkspaceScope } from "@/lib/offline/contracts";
import { readProjection,subscribeVault,syncProjection,unlocked,vaultExists,type VaultStatus } from "@/lib/offline/store";

export function useVault(scope:WorkspaceScope){
  const [view,setView]=useState<{exists:boolean;status:VaultStatus|null;failed:boolean}>({exists:false,status:null,failed:false});
  const refresh=useCallback(async(sync=false)=>{
    try{
      const exists=await vaultExists(scope);
      const status=exists&&unlocked(scope)?await(sync&&navigator.onLine?syncProjection(scope):readProjection(scope)):null;
      setView({exists,status,failed:false});
    }catch{
      setView(old=>({...old,status:null,failed:true}));
    }
  },[scope]);
  useEffect(()=>{
    let active=true;
    const handle=()=>{if(active)void refresh(false);};
    const sync=()=>{if(active&&document.visibilityState!=="hidden")void refresh(false);};
    const unsubscribe=subscribeVault(handle);
    window.addEventListener("online",sync);
    window.addEventListener("offline",handle);
    window.addEventListener("focus",sync);
    document.addEventListener("visibilitychange",sync);
    const timer=window.setInterval(sync,30_000);
    const initial=window.setTimeout(sync,0);
    return()=>{
      active=false;unsubscribe();window.clearInterval(timer);window.clearTimeout(initial);
      window.removeEventListener("online",sync);window.removeEventListener("offline",handle);
      window.removeEventListener("focus",sync);document.removeEventListener("visibilitychange",sync);
    };
  },[refresh]);
  return {...view,refresh};
}
