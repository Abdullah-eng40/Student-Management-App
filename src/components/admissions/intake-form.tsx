"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import type { ApplicationStatus } from "@/lib/admissions-status";
import { admissionStatus, admissionsCopy, admissionError } from "@/lib/i18n/admissions";
import type { Locale } from "@/lib/i18n/routing";
import { postAdmission } from "./request";

type Props = { locale: Locale } & (
  { mode: "create"; classes: { id: string; label: string }[] }
  | { mode: "transition"; applicationId: string; statuses: readonly ApplicationStatus[] }
);

const resultSchema = z.object({ id: z.uuid() });

export function IntakeForm(props: Props) {
  const copy = admissionsCopy(props.locale);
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
      setError(admissionError(props.locale, failure, copy.applicationFailure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="admissions-controls">
      {props.mode === "create" ? (
        <>
          <label>{copy.applicantName} <input dir="auto" name="name" required maxLength={150} disabled={busy} /></label>
          <label>{copy.intakeSource} <input dir="auto" name="source" maxLength={120} disabled={busy} /></label>
          <label>{copy.intakeClass}
            <select name="classId" required defaultValue="" disabled={busy}>
              <option value="">{copy.selectClass}</option>
              {props.classes.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
        </>
      ) : (
        <label>{copy.changeStatus}
          <select name="status" required defaultValue="" disabled={busy}>
            <option value="">{copy.selectStatus}</option>
            {props.statuses.map((status) => <option key={status} value={status}>{admissionStatus(props.locale, status)}</option>)}
          </select>
        </label>
      )}
      <button className="admissions-button" type="submit" disabled={busy}>
        {busy ? copy.saving : props.mode === "create" ? copy.recordEnquiry : copy.saveStatus}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
