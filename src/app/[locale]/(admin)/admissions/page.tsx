import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { applicationStatuses } from "@/lib/admissions-status";
import { admissionsCopy, admissionStatus } from "@/lib/i18n/admissions";
import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { intakeClasses, intakeSettings, listApplications } from "@/lib/server/admissions-data";
import { requirePageActor } from "@/lib/server/session";
import { IntakeForm } from "@/components/admissions/intake-form";
import { IntakeFieldSettings } from "@/components/admissions/detail-controls";
import { HttpError } from "@/lib/server/database";

export default async function AdmissionsPage({ params, searchParams }: LocaleProps & {
  searchParams: Promise<{ q?: string | string[]; status?: string | string[]; after?: string | string[] }>;
}) {
  const locale = await readLocale(params);
  const copy = admissionsCopy(locale);
  const actor = await requirePageActor(locale);
  const { q, status, after } = await searchParams;
  const search = typeof q === "string" ? q.slice(0, 100) : "";
  const filter = z.enum(applicationStatuses).safeParse(status).data ?? null;
  const cursor = after === undefined ? null : z.uuid().safeParse(after).data;
  if (after !== undefined && !cursor) notFound();
  const [page, classes, settings] = await Promise.all([
    listApplications(actor, search, filter, cursor ?? null).catch((error: unknown) => {
      if (error instanceof HttpError && error.status === 404) notFound();
      throw error;
    }), intakeClasses(actor), intakeSettings(actor),
  ]);
  const searchParamsFor = (next?: string) => {
    const query = new URLSearchParams();
    if (search) query.set("q", search);
    if (filter) query.set("status", filter);
    if (next) query.set("after", next);
    return `/${locale}/admissions${query.size ? "?" + query.toString() : ""}`;
  };
  return (
    <section className="admissions-flow">
      <h1>{copy.admissions}</h1><p>{copy.openAdmissions}</p>
      <Link className="admissions-link" href={`/${locale}/admissions/rollover`}>{copy.yearRollover}</Link>
      {settings.canManage && <IntakeFieldSettings definitions={settings.fields} locale={locale} />}
      {classes.length > 0 ? <IntakeForm locale={locale} mode="create" classes={classes} /> : <p>{copy.noClasses}</p>}
      <form className="admissions-controls">
        <label>{copy.searchApps} <input name="q" defaultValue={search} maxLength={100} dir="auto" /></label>
        <label>{copy.status} <select name="status" defaultValue={filter ?? ""}>
          <option value="">{copy.allStatuses}</option>
          {applicationStatuses.map(item => <option key={item} value={item}>{admissionStatus(locale, item)}</option>)}
        </select></label>
        <button type="submit">{copy.search}</button>
      </form>
      {page.items.length === 0 ? <p>{copy.noMatches}</p> : (
        <ul className="admissions-list">
          {page.items.map(application => <li key={application.id}>
            <h2><Link className="admissions-link" href={`/${locale}/admissions/${application.id}`}><bdi>{application.name}</bdi></Link></h2>
            <p>{admissionStatus(locale, application.status)}</p>
          </li>)}
        </ul>
      )}
      {(cursor || page.nextCursor) && <div className="admissions-pager">
        {cursor && <Link className="admissions-link" href={searchParamsFor()}>{copy.firstPage}</Link>}
        {page.nextCursor && <Link className="admissions-link" href={searchParamsFor(page.nextCursor)}>{copy.nextPage}</Link>}
      </div>}
    </section>
  );
}
