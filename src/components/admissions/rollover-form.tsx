"use client";

import { useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import type { promotionOptions } from "@/lib/server/promotions";
import { postAdmission } from "./request";

type Options = Awaited<ReturnType<typeof promotionOptions>>;
type Exception = "repeat" | "hold" | "graduate";

const dispositions = { promote: "Promote", repeat: "Repeat", hold: "Hold", graduate: "Graduate", unmapped: "Unmapped" };
const previewSchema = z.object({
  previewId: z.uuid(),
  rows: z.array(z.object({
    enrollmentId: z.uuid(),
    name: z.string(),
    disposition: z.enum(["promote", "repeat", "hold", "graduate", "unmapped"]),
    targetClassId: z.uuid().optional(),
  })),
});
const approvalSchema = z.object({ promotionId: z.uuid(), applied: z.number().int().nonnegative() });

export function RolloverForm({ years, classes, sources, canApprove }: Options & { canApprove: boolean }) {
  const [sourceYearId, setSourceYear] = useState("");
  const [targetYearId, setTargetYear] = useState("");
  const [exceptions, setExceptions] = useState<Record<string, Exception | "">>({});
  const [preview, setPreview] = useState<z.infer<typeof previewSchema> | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const operation = useRef<{ fingerprint: string; key: string } | null>(null);
  const sourceClasses = classes.filter((item) => item.yearId === sourceYearId);
  const targetClasses = classes.filter((item) => item.yearId === targetYearId);
  const cohort = sources.filter((item) => item.yearId === sourceYearId);

  function clearPreview() {
    setPreview(null);
    setSelected([]);
    setMessage("");
    setError("");
  }

  async function createPreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    clearPreview();
    const fields = new FormData(event.currentTarget);
    const mappings = sourceClasses.flatMap((item) => {
      const toClassId = fields.get(`map-${item.id}`);
      return typeof toClassId === "string" && toClassId ? [{ fromClassId: item.id, toClassId }] : [];
    });
    const overrides = cohort.flatMap((item) => {
      const disposition = exceptions[item.enrollmentId];
      if (!disposition) return [];
      const targetClassId = fields.get(`repeat-${item.enrollmentId}`);
      return [{ enrollmentId: item.enrollmentId, disposition, targetClassId: targetClassId ?? undefined }];
    });
    try {
      const result = await postAdmission("/api/v1/promotions", {
        action: "preview", sourceYearId, targetYearId, mappings, exceptions: overrides,
      });
      setPreview(previewSchema.parse(result));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The preview could not be created.");
    } finally {
      setPending(false);
    }
  }

  async function approve() {
    if (!preview || selected.length === 0) return;
    const enrollmentIds = [...selected].sort();
    const command = { action: "approve", previewId: preview.previewId, enrollmentIds };
    const fingerprint = JSON.stringify(command);
    if (operation.current?.fingerprint !== fingerprint) operation.current = { fingerprint, key: crypto.randomUUID() };
    setPending(true);
    setError("");
    try {
      const result = approvalSchema.parse(await postAdmission("/api/v1/promotions", command, operation.current.key));
      clearPreview();
      setMessage(`Applied rollover to ${result.applied} selected enrollments.`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The rollover could not be approved.");
    } finally {
      setPending(false);
    }
  }

  if (years.length < 2) return <p>Add source and target academic years to start a rollover.</p>;

  return (
    <>
      <form className="admissions-flow" onSubmit={createPreview} onChange={clearPreview}>
        <div className="admissions-controls">
          <label>Source academic year
            <select required value={sourceYearId} onChange={(event) => { setSourceYear(event.target.value); setExceptions({}); }}>
              <option value="">Select a year</option>
              {years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
            </select>
          </label>
          <label>Target academic year
            <select required value={targetYearId} onChange={(event) => { setTargetYear(event.target.value); setExceptions({}); }}>
              <option value="">Select a year</option>
              {years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
            </select>
          </label>
        </div>
        {sourceYearId && targetYearId && (
          <>
            <fieldset key={`${sourceYearId}:${targetYearId}`} className="admissions-controls">
              <legend>Class mappings</legend>
              {sourceClasses.map((item) => (
                <label key={item.id}>Map {item.name}
                  <select name={`map-${item.id}`}>
                    <option value="">Unmapped</option>
                    {targetClasses.map((target) => <option key={target.id} value={target.id}>{target.name}</option>)}
                  </select>
                </label>
              ))}
            </fieldset>
            {cohort.length === 0 ? <p>No eligible enrollments in this year.</p> : (
              <div className="admissions-table">
                <table>
                  <thead><tr><th scope="col">Student</th><th scope="col">Disposition</th><th scope="col">Target class</th></tr></thead>
                  <tbody>{cohort.map((item) => (
                    <tr key={item.enrollmentId}>
                      <th scope="row">{item.name}</th>
                      <td><select aria-label="Disposition" value={exceptions[item.enrollmentId] ?? ""}
                        onChange={(event) => setExceptions({ ...exceptions, [item.enrollmentId]: event.target.value as Exception | "" })}>
                        <option value="">Use class mapping</option>
                        <option value="repeat">Repeat</option><option value="hold">Hold</option><option value="graduate">Graduate</option>
                      </select></td>
                      <td>{exceptions[item.enrollmentId] === "repeat" && (
                        <select aria-label="Target class" name={`repeat-${item.enrollmentId}`} required defaultValue="">
                          <option value="">Select a class</option>
                          {targetClasses.map((target) => <option key={target.id} value={target.id}>{target.name}</option>)}
                        </select>
                      )}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
            <button className="admissions-button self-start" type="submit" disabled={pending || cohort.length === 0}>
              {pending ? "Working…" : "Preview rollover"}
            </button>
          </>
        )}
      </form>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {preview && (
        <section className="admissions-flow" aria-labelledby="rollover-preview">
          <h2 id="rollover-preview">Rollover preview</h2>
          <div className="admissions-table">
            <table>
              <thead><tr><th scope="col">Student</th><th scope="col">Disposition</th><th scope="col">Target class</th>{canApprove && <th scope="col">Select</th>}</tr></thead>
              <tbody>{preview.rows.map((row) => (
                <tr key={row.enrollmentId}>
                  <th scope="row">{row.name}</th>
                  <td>{dispositions[row.disposition]}</td>
                  <td>{targetClasses.find((item) => item.id === row.targetClassId)?.name ?? ""}</td>
                  {canApprove && <td><input type="checkbox" aria-label={`Include ${row.name}`}
                    disabled={pending || row.disposition === "hold" || row.disposition === "unmapped"}
                    checked={selected.includes(row.enrollmentId)}
                    onChange={(event) => setSelected(event.target.checked
                      ? [...selected, row.enrollmentId] : selected.filter((id) => id !== row.enrollmentId))} /></td>}
                </tr>
              ))}</tbody>
            </table>
          </div>
          {canApprove && (
            <button className="admissions-button self-start" type="button" disabled={pending || selected.length === 0} onClick={approve}>
              Approve rollover
            </button>
          )}
        </section>
      )}
    </>
  );
}
