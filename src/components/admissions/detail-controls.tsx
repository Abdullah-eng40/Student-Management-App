"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { IntakeField } from "@/lib/server/admissions-data";
import { postAdmission } from "./request";

type IntakeEndpoint = Parameters<typeof postAdmission>[0];

function useIntakeSave(endpoint: IntakeEndpoint = "/api/v1/admissions") {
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
      setMessage("Saved.");
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The changes could not be saved.");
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

export function IntakeFieldSettings({ definitions }: { definitions: IntakeField[] }) {
  const [fields, setFields] = useState(definitions);
  const { busy, message, error, save } = useIntakeSave();
  return (
    <details>
      <summary>Manage required intake fields</summary>
      <form className="admissions-flow" onSubmit={(event) => save(event, () => ({ action: "configure_fields", fields }))}>
        {fields.map((field, index) => (
          <div className="admissions-controls" key={field.id}>
            <label>Field name {index + 1}
              <input required maxLength={80} value={field.label} disabled={busy}
                onChange={(event) => setFields(fields.map((item) => item.id === field.id ? { ...item, label: event.target.value } : item))} />
            </label>
            <button type="button" aria-label={`Remove field ${index + 1}`} disabled={busy}
              onClick={() => setFields(fields.filter((item) => item.id !== field.id))}>Remove</button>
          </div>
        ))}
        <div className="admissions-controls">
          <button type="button" disabled={busy || fields.length >= 20}
            onClick={() => setFields([...fields, { id: crypto.randomUUID(), label: "" }])}>Add field</button>
          <button className="admissions-button" type="submit" disabled={busy}>Save required fields</button>
        </div>
        <Feedback error={error} message={message} />
      </form>
    </details>
  );
}

export function IntakeFieldValues({ applicationId, fields, values }: {
  applicationId: string; fields: IntakeField[]; values: Record<string, string>;
}) {
  const { busy, message, error, save } = useIntakeSave();
  return (
    <form className="admissions-controls" onSubmit={(event) => save(event, (form) => ({
      action: "update_fields", applicationId, fields: Object.fromEntries(form),
    }))}>
      {fields.map((field) => (
        <label key={field.id}>{field.label}<input name={field.id} defaultValue={values[field.id]} maxLength={500} disabled={busy} /></label>
      ))}
      <button className="admissions-button" type="submit" disabled={busy}>Save intake fields</button>
      <Feedback error={error} message={message} />
    </form>
  );
}

export function IntakeOwnerForm({ applicationId, ownerId, owners }: {
  applicationId: string; ownerId: string | null; owners: { id: string; label: string }[];
}) {
  const { busy, message, error, save } = useIntakeSave();
  return (
    <form className="admissions-controls" onSubmit={(event) => save(event, (form) => ({
      action: "assign_owner", applicationId, ownerId: form.get("ownerId"),
    }))}>
      <label>Intake owner
        <select name="ownerId" defaultValue={owners.some((owner) => owner.id === ownerId) ? ownerId ?? "" : ""} required disabled={busy}>
          <option value="">Select staff</option>
          {owners.map((owner) => <option key={owner.id} value={owner.id}>{owner.label}</option>)}
        </select>
      </label>
      <button type="submit" disabled={busy}>Save intake owner</button>
      <Feedback error={error} message={message} />
    </form>
  );
}

export function WithdrawalForm({ studentId }: { studentId: string }) {
  const { busy, error, message, save } = useIntakeSave(`/api/v1/students/${studentId}`);
  return (
    <form className="admissions-controls" onSubmit={(event) => save(event, (form) => ({
      action: "withdraw", effectiveDate: form.get("effectiveDate"), reason: form.get("reason"),
    }))}>
      <label>Withdrawal date <input name="effectiveDate" type="date" required disabled={busy} /></label>
      <label>Withdrawal reason <input name="reason" required maxLength={500} disabled={busy} /></label>
      <button className="admissions-button" type="submit" disabled={busy}>Record withdrawal</button>
      <Feedback error={error} message={message} />
    </form>
  );
}
