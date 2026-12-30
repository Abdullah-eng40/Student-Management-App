import Link from "next/link";
import { z } from "zod";
import { applicationStatuses, statusLabel } from "@/lib/admissions-status";
import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { intakeClasses, listApplications } from "@/lib/server/admissions-data";
import { requirePageActor } from "@/lib/server/session";
import { IntakeForm } from "@/components/admissions/intake-form";

export default async function AdmissionsPage({ params, searchParams }: LocaleProps & {
  searchParams: Promise<{ q?: string | string[]; status?: string | string[] }>;
}) {
  const locale = await readLocale(params);
  const actor = await requirePageActor(locale);
  const { q, status } = await searchParams;
  const search = typeof q === "string" ? q : "";
  const filter = z.enum(applicationStatuses).safeParse(status).data ?? null;
  const [applications, classes] = await Promise.all([listApplications(actor, search, filter), intakeClasses(actor)]);

  return (
    <section className="admissions-flow" lang="en">
      <h1>Admissions</h1>
      <Link className="admissions-link" href={`/${locale}/admissions/rollover`}>Year rollover</Link>
      {classes.length > 0 && <IntakeForm locale={locale} mode="create" classes={classes} />}
      <form className="admissions-controls">
        <label>Search applications <input name="q" defaultValue={search} maxLength={100} /></label>
        <label>Status <select name="status" defaultValue={filter ?? ""}>
          <option value="">All statuses</option>
          {applicationStatuses.map((item) => <option key={item} value={item}>{statusLabel(item)}</option>)}
        </select></label>
        <button type="submit">Search</button>
      </form>
      {applications.length === 0 ? <p>No matching applications.</p> : (
        <ul className="admissions-list">
          {applications.map((application) => (
            <li key={application.id}>
              <h2><Link className="admissions-link" href={`/${locale}/admissions/${application.id}`}>{application.name}</Link></h2>
              <p>{statusLabel(application.status)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
