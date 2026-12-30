"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { statusLabel, type ApplicationStatus } from "@/lib/admissions-status";
import type { Locale } from "@/lib/i18n/routing";
import { postAdmission } from "./request";

type Props = { locale: Locale } & (
  { mode: "create"; classes: { id: string; label: string }[] }
  | { mode: "transition"; applicationId: string; statuses: readonly ApplicationStatus[] }
);

const resultSchema = z.object({ id: z.uuid() });

export function IntakeForm(props: Props) {
  const router = useRouter();
  const operation = useRef<{ payload: string; key: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const body = props.mode === "create"
      ? { action: "create", name: fields.get("name"), source: fields.get("source"), classId: fields.get("classId") }
      : { action: "transition", applicationId: props.applicationId, status: fields.get("status") };
    const payload = JSON.stringify(body);
    if (operation.current?.payload !== payload) operation.current = { payload, key: crypto.randomUUID() };
    setBusy(true);
    setError("");
    try {
      const result = resultSchema.parse(await postAdmission("/api/v1/admissions", body, operation.current.key));
      if (props.mode === "create") router.push(`/${props.locale}/admissions/${result.id}`);
      else router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The application could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="admissions-controls">
      {props.mode === "create" ? (
        <>
          <label>Applicant name <input name="name" required maxLength={150} disabled={busy} /></label>
          <label>Intake source <input name="source" maxLength={120} disabled={busy} /></label>
          <label>Intake class
            <select name="classId" required defaultValue="" disabled={busy}>
              <option value="">Select a class</option>
              {props.classes.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
        </>
      ) : (
        <label>Change status
          <select name="status" required defaultValue="" disabled={busy}>
            <option value="">Select a status</option>
            {props.statuses.map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}
          </select>
        </label>
      )}
      <button className="admissions-button" type="submit" disabled={busy}>
        {busy ? "Saving…" : props.mode === "create" ? "Record enquiry" : "Save status"}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
