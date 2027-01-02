"use client";

import { useState, type FormEvent } from "react";
import type { CachedCatalog, WorkspaceScope } from "@/lib/offline/contracts";
import type { Locale } from "@/lib/i18n/routing";
import { saveOfflineCatalog } from "@/lib/offline/store";
import { useVault } from "./use-vault";
import { catalogCopy } from "@/lib/i18n/catalog";

const copy = {
  en: { title: "Saved class calendar", date: "Catalog date", save: "Save class calendar",
    saved: "Class calendar saved on this device.", stale: "Saved calendar may be out of date." },
  ur: { title: "محفوظ جماعتی کیلنڈر", date: "فہرست کی تاریخ", save: "جماعتی کیلنڈر محفوظ کریں",
    saved: "جماعتی کیلنڈر اس ڈیوائس پر محفوظ ہو گیا۔", stale: "محفوظ کیلنڈر پرانا ہو سکتا ہے۔" },
};

export function SaveClassCalendar({ scope, locale, today }: { scope: WorkspaceScope; locale: Locale; today: string }) {
  const { status } = useVault(scope);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const text = copy[locale];
  if (!status) return null;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "busy" || !navigator.onLine) return;
    const date = new FormData(event.currentTarget).get("date");
    if (typeof date !== "string" || !date) return;
    setState("busy");
    try {
      await saveOfflineCatalog(scope, date);
      setState("idle");
    } catch { setState("failed"); }
  }

  return <section className="admissions-flow" aria-label={text.title}>
    <h2>{text.title}</h2>
    <form className="admissions-controls" onSubmit={save}>
      <label>{text.date}<input dir="ltr" name="date" type="date" defaultValue={status.catalog?.date ?? today} required /></label>
      <button type="submit" disabled={state === "busy"}>{text.save}</button>
    </form>
    {status.catalog && <p role="status">{text.saved} <bdi dir="ltr">{status.catalog.date}</bdi></p>}
    {state === "failed" && <p role="alert">{catalogCopy[locale].unavailable}</p>}
  </section>;
}

export function CachedClassCalendar({ catalog, locale }: { catalog: CachedCatalog; locale: Locale }) {
  const labels = catalogCopy[locale];
  const text = copy[locale];
  return <section className="admissions-flow" aria-label={text.title}>
    <h2>{text.title}</h2>
    <p>{text.stale}</p>
    <p><bdi dir="ltr">{catalog.date} · {catalog.timezone}</bdi></p>
    <p>{catalog.working === null ? labels.unspecified : catalog.working ? labels.working : labels.nonWorking}</p>
    {catalog.override && <p><bdi>{catalog.override}</bdi></p>}
    {catalog.classes.length > 0 ? <ul className="admissions-list">
      {catalog.classes.map(row => <li key={row.id}><h3><bdi>{row.name}</bdi></h3><p><bdi>{row.year}</bdi></p></li>)}
    </ul> : <p>{labels.empty}</p>}
  </section>;
}
