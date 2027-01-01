"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { lockVault,hasPendingOfflineWork,leaveOfflineWorkspace } from "@/lib/offline/store";
import type { WorkspaceScope } from "@/lib/offline/contracts";
import type { Locale } from "@/lib/i18n/routing";
import { offlineCopy } from "@/lib/i18n/offline";

type SettingsEndpoint = "/api/v1/auth/session" | "/api/v1/auth/logout" | "/api/v1/schools"
  | "/api/v1/campuses" | "/api/v1/memberships";

const errorBody = z.object({ error: z.object({ message: z.string() }) });

export function SettingsForm({ endpoint, method = "POST", label, action, targetId, redirectTo, children,offlineScope,locale="en" }: {
  endpoint: SettingsEndpoint; method?: "POST" | "PATCH"; label: string; action?: string; targetId?: string;
  redirectTo?: string; children?: ReactNode; offlineScope?:WorkspaceScope;locale?:Locale;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const command = { ...values, ...(action ? { action } : {}), ...(targetId ? { id: targetId } : {}) };
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      if(offlineScope&&(endpoint==="/api/v1/auth/session"||endpoint==="/api/v1/auth/logout")){
        let pending:boolean;
        try{pending=await hasPendingOfflineWork(offlineScope);}
        catch{if(!window.confirm(offlineCopy[locale].storageWarning))return;pending=false;}
        if(pending&&!window.confirm(offlineCopy[locale].leaveWarning))return;
        try{await leaveOfflineWorkspace();}catch{lockVault(true);}
      }
      const response = await fetch(endpoint, {
        method, cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(command),
      });
      if (!response.ok) {
        const result = errorBody.safeParse(await response.json());
        throw new Error(result.success ? result.data.error.message : "The change could not be saved.");
      }
      if (endpoint === "/api/v1/auth/session" || endpoint === "/api/v1/auth/logout") lockVault(true);
      if (redirectTo) window.location.replace(redirectTo);
      else {
        setSaved(true);
        router.refresh();
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The change could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="admissions-flow">
      <fieldset disabled={busy} className="admissions-controls">
        {children}
        <button type="submit" className="admissions-button">{busy ? "Working…" : label}</button>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      {saved && <p role="status">Saved.</p>}
    </form>
  );
}
