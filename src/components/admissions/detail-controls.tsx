"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { IntakeField } from "@/lib/server/admissions-data";
import type { Locale } from "@/lib/i18n/routing";
import { admissionsCopy, admissionError } from "@/lib/i18n/admissions";
import { postAdmission } from "./request";

type IntakeEndpoint = Parameters<typeof postAdmission>[0];

function useIntakeSave(locale: Locale, endpoint: IntakeEndpoint = "/api/v1/admissions") {
  const copy = admissionsCopy(locale);
  const router = useRouter();
  const last = useRef<{ fingerprint: string; key: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>, body: (form: FormData) => object) {
    event.preventDefault();
    const command = body(new FormData(event.currentTarget));
    const fingerprint = JSON.stringify(command);
    if (last.current?.fingerprint !== fingerprint) last.current = { fingerprint, key: crypto.randomUUID() };
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await postAdmission(endpoint, command, last.current.key);
      setMessage(copy.saved);
      router.refresh();
    } catch (failure) {
      setError(admissionError(locale, failure, copy.failure));
    } finally {
      setBusy(false);
    }
  }
  return { busy, message, error, save };
}

function Feedback({ error, message }: { error: string; message: string }) {
  if (error) return <p role="alert">{error}</p>;
  return message ? <p role="status">{message}</p> : null;
}

export function IntakeFieldSettings({ definitions, locale }: { definitions: IntakeField[]; locale: Locale }) {
  const copy = admissionsCopy(locale);
  const [fields, setFields] = useState(definitions);
  const { busy, message, error, save } = useIntakeSave(locale);
  return (
    <details>
      <summary>{copy.manageFields}</summary>
      <form className="admissions-flow" onSubmit={(event) => save(event, () => ({ action: "configure_fields", fields }))}>
        {fields.map((field, index) => (
          <div className="admissions-controls" key={field.id}>
            <label>{copy.fieldName} {index + 1}
              <input required maxLength={80} value={field.label} disabled={busy}
                onChange={(event) => setFields(fields.map((item) => item.id === field.id ? { ...item, label: event.target.value } : item))} />
            </label>
            <button type="button" aria-label={`${copy.removeField} ${index + 1}`} disabled={busy}
              onClick={() => setFields(fields.filter((item) => item.id !== field.id))}>{copy.remove}</button>
          </div>
        ))}
        <div className="admissions-controls">
          <button type="button" disabled={busy || fields.length >= 20}
            onClick={() => setFields([...fields, { id: crypto.randomUUID(), label: "" }])}>{copy.addField}</button>
          <button className="admissions-button" type="submit" disabled={busy}>{copy.saveRequired}</button>
        </div>
        <Feedback error={error} message={message} />
      </form>
    </details>
  );
}

export function IntakeFieldValues({ applicationId, fields, values, locale }: {
  applicationId: string; fields: IntakeField[]; values: Record<string, string>; locale: Locale;
}) {
  const copy = admissionsCopy(locale);
  const { busy, message, error, save } = useIntakeSave(locale);
  return (
    <form className="admissions-controls" onSubmit={(event) => save(event, (form) => ({
      action: "update_fields", applicationId, fields: Object.fromEntries(form),
    }))}>
      {fields.map((field) => (
        <label key={field.id}>{field.label}<input name={field.id} defaultValue={values[field.id]} maxLength={500} disabled={busy} /></label>
      ))}
      <button className="admissions-button" type="submit" disabled={busy}>{copy.saveFields}</button>
      <Feedback error={error} message={message} />
    </form>
  );
}

export function IntakeOwnerForm({ applicationId, ownerId, owners, locale }: {
  applicationId: string; ownerId: string | null; owners: { id: string; label: string }[]; locale: Locale;
}) {
  const copy = admissionsCopy(locale);
  const { busy, message, error, save } = useIntakeSave(locale);
  return (
    <form className="admissions-controls" onSubmit={(event) => save(event, (form) => ({
      action: "assign_owner", applicationId, ownerId: form.get("ownerId"),
    }))}>
      <label>{copy.intakeOwner}
        <select name="ownerId" defaultValue={owners.some((owner) => owner.id === ownerId) ? ownerId ?? "" : ""} required disabled={busy}>
          <option value="">{copy.selectStaff}</option>
          {owners.map((owner) => <option key={owner.id} value={owner.id}>{owner.label}</option>)}
        </select>
      </label>
      <button type="submit" disabled={busy}>{copy.saveOwner}</button>
      <Feedback error={error} message={message} />
    </form>
  );
}

export function WithdrawalForm({ studentId, locale }: { studentId: string; locale: Locale }) {
  const copy = admissionsCopy(locale);
  const { busy, error, message, save } = useIntakeSave(locale, `/api/v1/students/${studentId}`);
  return (
    <form className="admissions-controls" onSubmit={(event) => save(event, (form) => ({
      action: "withdraw", effectiveDate: form.get("effectiveDate"), reason: form.get("reason"),
    }))}>
      <label>{copy.withdrawalDate} <input name="effectiveDate" type="date" required disabled={busy} /></label>
      <label>{copy.withdrawalReason} <input dir="auto" name="reason" required maxLength={500} disabled={busy} /></label>
      <button className="admissions-button" type="submit" disabled={busy}>{copy.recordWithdrawal}</button>
      <Feedback error={error} message={message} />
    </form>
  );
}
