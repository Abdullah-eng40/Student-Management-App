"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { noticeCopy } from "@/lib/i18n/announcements";
import type { Locale } from "@/lib/i18n/routing";
import type { Notice } from "@/lib/server/announcements";

class NoticeError extends Error {
  constructor(readonly status: number) { super("Notice mutation failed."); }
}

function useNoticeMutation(locale: Locale) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const retry = useRef<{ body: string; key: string } | null>(null);
  const copy = noticeCopy[locale];
  const router = useRouter();

  async function submit(command: object, openDetail = false) {
    if (busy) return;
    const body = JSON.stringify(command);
    if (retry.current?.body !== body) retry.current = { body, key: crypto.randomUUID() };
    setError("");
    setSaved(false);
    setBusy(true);
    try {
      const response = await fetch("/api/v1/announcements", { method: "POST", body, cache: "no-store",
        headers: { "Content-Type": "application/json", "Idempotency-Key": retry.current.key } });
      if (!response.ok) throw new NoticeError(response.status);
      const parsed = z.object({ data: z.object({ id: z.uuid() }) }).parse(await response.json());
      retry.current = null;
      setSaved(true);
      if (openDetail) router.push(`/${locale}/announcements/${parsed.data.id}`);
      router.refresh();
    } catch (problem) {
      const status = problem instanceof NoticeError ? problem.status : 0;
      setError(status === 400 ? copy.invalid : status === 409 ? copy.conflict
        : [401, 403, 404].includes(status) ? copy.access : copy.unavailable);
    } finally {
      setBusy(false);
    }
  }

  return { submit, busy, saved, error, setError };
}

function timestamp(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !value) return null;
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? null : date.toISOString();
}

function localTimestamp(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function NoticeDraft({ locale, campusId, schoolWide, classes, current }: {
  locale: Locale; campusId: string; schoolWide: boolean; classes: { id: string; name: string }[]; current?: Notice;
}) {
  const copy = noticeCopy[locale];
  const mutation = useNoticeMutation(locale);
  const [audience, setAudience] = useState(current?.audience ?? "campus");
  const [expiry, setExpiry] = useState<string | undefined>();

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const expiresAt = timestamp(form.get("expiry"));
    if (!expiresAt) { mutation.setError(copy.invalid); return; }
    const target = audience === "school" ? { type: audience } : audience === "class"
      ? { type: audience, campusId, classId: form.get("classId") } : { type: "campus", campusId };
    void mutation.submit({
      ...(current ? { action: "edit", noticeId: current.id, version: current.version } : { action: "create" }),
      title: form.get("title"), description: form.get("description"), audience: target, expiresAt,
    }, !current);
  }

  return <form className="notice-form" onSubmit={save}>
    <fieldset disabled={mutation.busy}>
      <label>{copy.noticeTitle}<input dir="auto" name="title" defaultValue={current?.title} maxLength={150} required /></label>
      <label>{copy.description}<textarea dir="auto" name="description" defaultValue={current?.description} rows={4} maxLength={5000} required /></label>
      <label>{copy.audience}<select value={audience} onChange={event => {
        const value = event.target.value;
        if (value === "school" || value === "campus" || value === "class") setAudience(value);
      }}>
        {schoolWide && <option value="school">{copy.school}</option>}
        <option value="campus">{copy.campus}</option>
        {classes.length > 0 && <option value="class">{copy.class}</option>}
      </select></label>
      {audience === "class" && <label>{copy.class}<select name="classId" defaultValue={current?.classId ?? ""} required>
        <option value="">{copy.selectClass}</option>
        {classes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>}
      <label>{copy.expiry}<input name="expiry" type="datetime-local" dir="ltr" required
        ref={input => { if (input && current && !input.value && expiry === undefined) input.value = localTimestamp(current.expiresAt); }}
        onChange={event => setExpiry(event.target.value)} /></label>
      <button className="admissions-button" type="submit">{mutation.busy ? copy.busy : current ? copy.update : copy.save}</button>
    </fieldset>
    {mutation.error && <p role="alert">{mutation.error}</p>}
    {mutation.saved && <p role="status">{copy.saved}</p>}
  </form>;
}

export function NoticeApproval({ locale, notice }: { locale: Locale; notice: Notice }) {
  const copy = noticeCopy[locale];
  const mutation = useNoticeMutation(locale);

  function schedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const publishAt = timestamp(new FormData(event.currentTarget).get("publishAt"));
    if (!publishAt) { mutation.setError(copy.invalid); return; }
    void mutation.submit({ action: "publish", noticeId: notice.id, version: notice.version, publishAt });
  }

  return <div className="notice-form">
    {notice.status === "draft" && <>
      <button className="admissions-button" type="button" disabled={mutation.busy}
        onClick={() => void mutation.submit({ action: "publish", noticeId: notice.id, version: notice.version })}>{copy.publish}</button>
      <form className="admissions-controls" onSubmit={schedule}>
        <label>{copy.scheduledFor}<input name="publishAt" type="datetime-local" dir="ltr" required /></label>
        <button type="submit" disabled={mutation.busy}>{copy.schedule}</button>
      </form>
    </>}
    {(notice.status === "published" || notice.status === "scheduled") &&
      <button type="button" disabled={mutation.busy}
        onClick={() => void mutation.submit({ action: "withdraw", noticeId: notice.id })}>{copy.withdraw}</button>}
    {mutation.busy && <p role="status">{copy.busy}</p>}
    {mutation.error && <p role="alert">{mutation.error}</p>}
    {mutation.saved && <p role="status">{copy.saved}</p>}
  </div>;
}
