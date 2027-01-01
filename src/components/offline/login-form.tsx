"use client";
import { useState,type FormEvent } from "react";
import type { Locale } from "@/lib/i18n/routing";
import { leaveOfflineWorkspace,lockVault } from "@/lib/offline/store";

export function LoginForm({locale}:{locale:Locale}){
 const [busy,setBusy]=useState(false);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();const form=event.currentTarget;setBusy(true);
  try{await leaveOfflineWorkspace();}catch{lockVault(true);}
  form.submit();
 }
 return <form action="/api/v1/auth/login" method="post" className="admissions-controls" onSubmit={submit}>
   <input type="hidden" name="locale" value={locale}/>
   <label>Email <input name="email" type="email" maxLength={254} autoComplete="username" required/></label>
   <label>Password <input name="password" type="password" maxLength={1024} autoComplete="current-password" required/></label>
   <button className="admissions-button" type="submit" disabled={busy}>Sign in</button>
 </form>;
}
