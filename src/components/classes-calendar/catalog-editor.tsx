"use client";

import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { CatalogResource } from "@/lib/classes-calendar/contracts";
import type { Locale } from "@/lib/i18n/routing";
import { catalogCopy } from "@/lib/i18n/catalog";

type Option = { value: string; label: string };
export type Field = { key: string; text: string; optional?: boolean } & (
  { kind: "text" | "date"; initial?: string; max?: number } |
  { kind: "choice"; initial?: string; options: Option[]; asNumber?: boolean } |
  { kind: "toggle"; initial?: boolean }
);
type Slot = { day: number; start: string; end: string };
const serverOnline = () => true;
function subscribe(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => { window.removeEventListener("online", callback); window.removeEventListener("offline", callback); };
}
type MutationState = "idle" | "pending" | "saved" | "conflict" | "invalid" | "forbidden" | "failed" | "offline";

function useCatalogMutation(locale: Locale) {
  const router = useRouter();
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, serverOnline);
  const [state, setState] = useState<MutationState>("idle");
  const inFlight = useRef(false);
  const last = useRef<{ body: string; key: string } | null>(null);
  const copy = catalogCopy[locale];

  async function submit(path: string, method: "POST" | "PATCH", payload: Record<string, unknown>) {
    if (inFlight.current) return false;
    if (!navigator.onLine) { setState("offline"); return false; }
    const body = JSON.stringify(payload);
    if (last.current?.body !== body) last.current = { body, key: crypto.randomUUID() };
    setState("pending");
    inFlight.current = true;
    try {
      const result = await fetch(path, {
        method, headers: { "Content-Type": "application/json", "Idempotency-Key": last.current.key }, body,
        cache: "no-store", credentials: "same-origin", signal: AbortSignal.timeout(12_000),
      });
      if (!result.ok) {
        setState(result.status === 409 ? "conflict" : result.status === 400 ? "invalid" :
          [401, 403, 404].includes(result.status) ? "forbidden" : "failed");
        return false;
      }
      setState("saved");
      last.current = null;
      router.refresh();
      return true;
    } catch {
      setState(navigator.onLine ? "failed" : "offline");
      return false;
    } finally {
      inFlight.current = false;
    }
  }
  const status = !online || state === "offline" ? copy.online : state === "pending" ? copy.saving :
    state === "idle" ? "" : copy[state];
  return { submit, copy, status, pending: state === "pending", disabled: !online || state === "pending",
    error: ["failed", "conflict", "invalid", "forbidden"].includes(state) };
}

export function CatalogEditor({ locale, resource, fields, record, availability }: {
  locale: Locale; resource: CatalogResource; fields: Field[];
  record?: { id: string; version: number }; availability?: Slot[];
}) {
  const { submit, copy, status, disabled, error, pending } = useCatalogMutation(locale);
  const [slots, setSlots] = useState(() => (availability ?? []).map((slot, index) => ({ ...slot, key: index })));
  const nextSlot = useRef(slots.length);
  const missingRequired = fields.some(field => field.kind === "choice" && !field.optional && !field.options.length);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const initial = new FormData(form);
    const payload: Record<string, unknown> = record ? { id: record.id, version: record.version } : {};
    for (const field of fields) {
      const value = initial.get(field.key);
      if (field.kind === "toggle") payload[field.key] = value === "on";
      else if (typeof value === "string" && value !== "") payload[field.key] = field.kind === "choice" && field.asNumber ? Number(value) : value;
      else if (record && field.kind === "date" && field.optional) payload[field.key] = null;
    }
    if (resource === "staff") payload.availability = slots.map(({ day, start, end }) => ({ day, start, end }));
    if (await submit("/api/v1/" + resource, record ? "PATCH" : "POST", payload) && !record) {
      form.reset();
      setSlots([]);
    }
  }
  return <form className="catalog-edit" aria-busy={pending} onSubmit={save}>
    <div className="catalog-fields">{fields.map(field => <label key={field.key}>
      <span>{field.text}</span>
      {field.kind === "toggle" ? <input name={field.key} type="checkbox" defaultChecked={field.initial} /> :
        field.kind === "choice" ? <select name={field.key} defaultValue={field.initial ?? ""} required={!field.optional}>
          <option value="">{copy.select}</option>
          {field.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select> :
        <input name={field.key} type={field.kind} defaultValue={field.initial}
          dir={field.kind === "date" || field.key === "employeeNo" ? "ltr" : "auto"}
          maxLength={field.max ?? 120} required={!field.optional} />}
    </label>)}</div>
    {resource === "staff" && <fieldset className="catalog-availability">
      <legend>{copy.availability}</legend>
      {slots.map(slot => <div key={slot.key} className="catalog-fields">
        <label>{copy.weekday}<select value={slot.day} onChange={event => {
          const day = Number(event.target.value);
          setSlots(rows => rows.map(row => row.key === slot.key ? { ...row, day } : row));
        }}>{copy.weekdays.map((label, day) => <option value={day} key={day}>{label}</option>)}</select></label>
        <label>{copy.startsAt}<input type="time" dir="ltr" required value={slot.start} onChange={event => {
          const start = event.target.value;
          setSlots(rows => rows.map(row => row.key === slot.key ? { ...row, start } : row));
        }} /></label>
        <label>{copy.endsAt}<input type="time" dir="ltr" required value={slot.end} onChange={event => {
          const end = event.target.value;
          setSlots(rows => rows.map(row => row.key === slot.key ? { ...row, end } : row));
        }} /></label>
        <button type="button" onClick={() => setSlots(rows => rows.filter(row => row.key !== slot.key))}>{copy.remove}</button>
      </div>)}
      <button type="button" disabled={slots.length >= 42} onClick={() => {
        const key = nextSlot.current++;
        setSlots(rows => [...rows, { key, day: 1, start: "", end: "" }]);
      }}>{copy.addSlot}</button>
    </fieldset>}
    {missingRequired && <p role="status">{copy.noOptions}</p>}
    <button className="catalog-primary" type="submit" disabled={disabled || missingRequired}>{pending ? copy.saving : copy.save}</button>
    {status && <p role={error ? "alert" : "status"}>{status}</p>}
  </form>;
}

export function CatalogArchive({ locale, resource, record }: {
  locale: Locale; resource: CatalogResource; record: { id: string; version: number };
}) {
  const { submit, copy, status, disabled, error } = useCatalogMutation(locale);
  return <details><summary>{copy.archive}</summary>
    <p>{copy.archiveNote}</p>
    <button type="button" disabled={disabled} onClick={() => void submit("/api/v1/" + resource, "PATCH",
      { id: record.id, version: record.version, archived: true })}>{copy.confirmArchive}</button>
    {status && <p role={error ? "alert" : "status"}>{status}</p>}
  </details>;
}

export function CalendarPreferences({ locale, settings }: {
  locale: Locale; settings: { version: number; timezone: string; class_label: "class" | "batch"; working_weekdays: number[] | null };
}) {
  const { submit, copy, status, disabled, error } = useCatalogMutation(locale);
  const [enabled, setEnabled] = useState(settings.working_weekdays !== null);
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void submit("/api/v1/calendar/settings", "PATCH", {
      version: settings.version, timezone: fields.get("timezone"), classLabel: fields.get("label"),
      workingWeekdays: enabled ? fields.getAll("weekday").map(Number) : null,
    });
  }
  return <form onSubmit={save} className="catalog-edit">
    <div className="catalog-fields">
      <label>{copy.timezone}<input name="timezone" defaultValue={settings.timezone} maxLength={100} required dir="ltr" /></label>
      <label>{copy.classLabel}<select name="label" defaultValue={settings.class_label}>
        <option value="class">{copy.classes}</option><option value="batch">{copy.batches}</option>
      </select></label>
    </div>
    <fieldset className="catalog-availability"><legend>{copy.workingWeekdays}</legend>
      <label><input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} /> {copy.useWeek}</label>
      {enabled && <div className="catalog-fields">{copy.weekdays.map((day, index) => <label key={day}>
        <span>{day}</span><input type="checkbox" name="weekday" value={index} defaultChecked={settings.working_weekdays?.includes(index)} />
      </label>)}</div>}
    </fieldset>
    <button className="catalog-primary" type="submit" disabled={disabled}>{copy.save}</button>
    {status && <p role={error ? "alert" : "status"}>{status}</p>}
  </form>;
}
