"use client";

import { useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import type { promotionOptions, Source } from "@/lib/server/promotions";
import type { Locale } from "@/lib/i18n/routing";
import { admissionsCopy, admissionError, admissionDate } from "@/lib/i18n/admissions";
import { postAdmission } from "./request";

type Options = Awaited<ReturnType<typeof promotionOptions>>;
type Exception = "repeat" | "hold" | "graduate";
type Override = { disposition: Exception; targetClassId?: string };
const pageSize = 50;
const sourceSchema = z.array(z.object({
  enrollmentId: z.uuid(), studentId: z.uuid(), name: z.string(), sourceClassId: z.uuid(), yearId: z.uuid(),
}));
const previewSchema = z.object({
  previewId: z.uuid(), approvableOn: z.iso.date(), canApplyNow: z.boolean(),
  rows: z.array(z.object({
    enrollmentId: z.uuid(), name: z.string(),
    disposition: z.enum(["promote", "repeat", "hold", "graduate", "unmapped"]),
    targetClassId: z.uuid().optional(),
  })),
});
const approvalSchema = z.object({ promotionId: z.uuid(), applied: z.number().int().nonnegative() });

function Pager({ count, page, setPage, locale }: { count: number; page: number; setPage: (n: number) => void; locale: Locale }) {
  const copy = admissionsCopy(locale);
  const pages = Math.max(1, Math.ceil(count / pageSize));
  if (pages < 2) return null;
  return <div className="admissions-pager">
    <button type="button" onClick={() => setPage(page - 1)} disabled={page === 0}>{copy.previousPage}</button>
    <span role="status">{copy.page} <bdi>{page + 1}</bdi> {copy.of} <bdi>{pages}</bdi></span>
    <button type="button" onClick={() => setPage(page + 1)} disabled={page + 1 >= pages}>{copy.nextPage}</button>
  </div>;
}

export function RolloverForm({ years, classes, canApprove, locale }: Options & { canApprove: boolean; locale: Locale }) {
  const copy = admissionsCopy(locale);
  const [sourceYearId, setSourceYear] = useState("");
  const [targetYearId, setTargetYear] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const [sourceLoading, setSourceLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [sourcePage, setSourcePage] = useState(0);
  const [previewPage, setPreviewPage] = useState(0);
  const [mappings, setMappings] = useState<Record<string, string>>({});
  const [exceptions, setExceptions] = useState<Record<string, Override>>({});
  const [preview, setPreview] = useState<z.infer<typeof previewSchema> | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const operation = useRef<{ fingerprint: string; key: string } | null>(null);
  const request = useRef<AbortController | null>(null);
  const sourceClasses = classes.filter(item => item.yearId === sourceYearId);
  const targetClasses = classes.filter(item => item.yearId === targetYearId);

  function clearPreview() {
    setPreview(null);
    setPreviewPage(0);
    setSelected([]);
    setMessage("");
    setError("");
  }

  async function loadSources(yearId: string) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setSources([]);
    setSourcePage(0);
    setLoadError("");
    if (!yearId) { setSourceLoading(false); return; }
    setSourceLoading(true);
    try {
      const response = await fetch(`/api/v1/promotions?sourceYearId=${encodeURIComponent(yearId)}`, { signal: controller.signal, cache: "no-store" });
      if (!response.ok) throw new Error(copy.cohortFailure);
      const payload = z.object({ data: sourceSchema }).parse(await response.json());
      if (!controller.signal.aborted) setSources(payload.data);
    } catch (failure) {
      if (!controller.signal.aborted) setLoadError(admissionError(locale, failure, copy.cohortFailure));
    } finally {
      if (!controller.signal.aborted) setSourceLoading(false);
    }
  }

  async function createPreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearPreview();
    if (Object.values(exceptions).some(item => item.disposition === "repeat" && !item.targetClassId)) {
      setError(copy.selectClass); return;
    }
    setPending(true);
    try {
      const result = await postAdmission("/api/v1/promotions", {
        action: "preview", sourceYearId, targetYearId,
        mappings: Object.entries(mappings).filter(([, value]) => value).map(([fromClassId, toClassId]) => ({ fromClassId, toClassId })),
        exceptions: Object.entries(exceptions).map(([enrollmentId, override]) => ({ enrollmentId, ...override })),
      });
      setPreview(previewSchema.parse(result));
    } catch (failure) {
      setError(admissionError(locale, failure, copy.previewFailure));
    } finally {
      setPending(false);
    }
  }

  async function approve() {
    if (!preview || !preview.canApplyNow || selected.length === 0) return;
    const enrollmentIds = [...selected].sort();
    const command = { action: "approve", previewId: preview.previewId, enrollmentIds };
    const fingerprint = JSON.stringify(command);
    if (operation.current?.fingerprint !== fingerprint) operation.current = { fingerprint, key: crypto.randomUUID() };
    setPending(true);
    setError("");
    try {
      const result = approvalSchema.parse(await postAdmission("/api/v1/promotions", command, operation.current.key));
      clearPreview();
      setExceptions({});
      setMessage(`${copy.applied} ${result.applied} ${copy.selected}`);
      await loadSources(sourceYearId);
    } catch (failure) {
      setError(admissionError(locale, failure, copy.approvalFailure));
    } finally {
      setPending(false);
    }
  }

  if (years.length < 2) return <p>{copy.addYears}</p>;
  const page = sources.slice(sourcePage * pageSize, (sourcePage + 1) * pageSize);
  const eligibleRows = preview?.rows.filter(row => row.disposition !== "hold" && row.disposition !== "unmapped") ?? [];

  return (
    <>
      <form className="admissions-flow" onSubmit={createPreview}>
        <div className="admissions-controls">
          <label>{copy.sourceYear}
            <select required value={sourceYearId} disabled={pending} onChange={event => {
              setSourceYear(event.target.value); setMappings({}); setExceptions({}); clearPreview();
              void loadSources(event.target.value);
            }}>
              <option value="">{copy.selectYear}</option>
              {years.map(year => <option key={year.id} value={year.id}>{year.name}</option>)}
            </select>
          </label>
          <label>{copy.targetYear}
            <select required value={targetYearId} disabled={pending} onChange={event => {
              setTargetYear(event.target.value); setMappings({}); setExceptions({}); clearPreview();
            }}>
              <option value="">{copy.selectYear}</option>
              {years.map(year => <option key={year.id} value={year.id}>{year.name}</option>)}
            </select>
          </label>
        </div>
        {sourceLoading && <p role="status">{copy.loading}</p>}
        {loadError && <div><p role="alert">{loadError}</p><button type="button" onClick={() => void loadSources(sourceYearId)}>{copy.retry}</button></div>}
        {sourceYearId && targetYearId && !sourceLoading && !loadError && (
          <>
            <fieldset className="admissions-controls">
              <legend>{copy.classMappings}</legend>
              {sourceClasses.map(item => (
                <label key={item.id}>{copy.map} <bdi>{item.name}</bdi>
                  <select disabled={pending} value={mappings[item.id] ?? ""} onChange={event => {
                    setMappings(current => ({ ...current, [item.id]: event.target.value })); clearPreview();
                  }}>
                    <option value="">{copy.unmapped}</option>
                    {targetClasses.map(target => <option key={target.id} value={target.id}>{target.name}</option>)}
                  </select>
                </label>
              ))}
            </fieldset>
            {sources.length === 0 ? <p>{copy.noEligible}</p> : (
              <>
                <div className="admissions-table" tabIndex={0} aria-label={copy.student}>
                  <table>
                    <thead><tr><th scope="col">{copy.student}</th><th scope="col">{copy.disposition}</th><th scope="col">{copy.targetClass}</th></tr></thead>
                    <tbody>{page.map(item => (
                      <tr key={item.enrollmentId}>
                        <th scope="row"><bdi>{item.name}</bdi></th>
                        <td><select aria-label={copy.disposition} disabled={pending} value={exceptions[item.enrollmentId]?.disposition ?? ""}
                          onChange={event => {
                            const disposition = z.enum(["repeat", "hold", "graduate"]).safeParse(event.target.value);
                            setExceptions(current => {
                              const next = { ...current };
                              if (disposition.success) next[item.enrollmentId] = { disposition: disposition.data };
                              else delete next[item.enrollmentId];
                              return next;
                            });
                            clearPreview();
                          }}>
                          <option value="">{copy.useMapping}</option>
                          <option value="repeat">{copy.repeat}</option><option value="hold">{copy.hold}</option><option value="graduate">{copy.graduate}</option>
                        </select></td>
                        <td>{exceptions[item.enrollmentId]?.disposition === "repeat" && (
                          <select aria-label={copy.targetClass} disabled={pending} value={exceptions[item.enrollmentId]?.targetClassId ?? ""}
                            onChange={event => {
                              setExceptions(current => ({ ...current, [item.enrollmentId]: { disposition: "repeat", targetClassId: event.target.value } }));
                              clearPreview();
                            }}>
                            <option value="">{copy.selectClass}</option>
                            {targetClasses.map(target => <option key={target.id} value={target.id}>{target.name}</option>)}
                          </select>
                        )}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
                <Pager count={sources.length} page={sourcePage} setPage={setSourcePage} locale={locale} />
              </>
            )}
            <button className="admissions-button self-start" type="submit" disabled={pending || sources.length === 0}>
              {pending ? copy.working : copy.previewRollover}
            </button>
          </>
        )}
      </form>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {preview && (
        <section className="admissions-flow" aria-labelledby="rollover-preview">
          <h2 id="rollover-preview">{copy.rolloverPreview}</h2>
          {!preview.canApplyNow && <p role="status">{copy.approvalOn} <bdi>{admissionDate(locale, preview.approvableOn)}</bdi></p>}
          {canApprove && <>
            <div className="admissions-pager">
              <button type="button" disabled={pending || !preview.canApplyNow} onClick={() => setSelected(eligibleRows.map(row => row.enrollmentId))}>{copy.selectAll}</button>
              <button type="button" disabled={pending || selected.length === 0} onClick={() => setSelected([])}>{copy.clearSelection}</button>
              <span role="status">{copy.selectedCount}: <bdi>{selected.length}</bdi></span>
            </div>
          </>}
          <div className="admissions-table" tabIndex={0} aria-label={copy.rolloverPreview}>
            <table>
              <thead><tr><th scope="col">{copy.student}</th><th scope="col">{copy.disposition}</th><th scope="col">{copy.targetClass}</th>{canApprove && <th scope="col">{copy.select}</th>}</tr></thead>
              <tbody>{preview.rows.slice(previewPage * pageSize, (previewPage + 1) * pageSize).map(row => (
                <tr key={row.enrollmentId}>
                  <th scope="row"><bdi>{row.name}</bdi></th>
                  <td>{copy[row.disposition]}</td>
                  <td><bdi>{targetClasses.find(item => item.id === row.targetClassId)?.name ?? ""}</bdi></td>
                  {canApprove && <td><input type="checkbox" aria-label={`${copy.include} ${row.name}`}
                    disabled={pending || !preview.canApplyNow || row.disposition === "hold" || row.disposition === "unmapped"}
                    checked={selected.includes(row.enrollmentId)}
                    onChange={event => setSelected(current => event.target.checked
                      ? [...current, row.enrollmentId] : current.filter(id => id !== row.enrollmentId))} /></td>}
                </tr>
              ))}</tbody>
            </table>
          </div>
          <Pager count={preview.rows.length} page={previewPage} setPage={setPreviewPage} locale={locale} />
          {canApprove && <button className="admissions-button self-start" type="button" disabled={pending || !preview.canApplyNow || selected.length === 0} onClick={() => void approve()}>
            {copy.approveRollover}
          </button>}
        </section>
      )}
    </>
  );
}
