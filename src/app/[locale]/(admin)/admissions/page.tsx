import Link from "next/link";
import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { listApplications } from "@/lib/server/admissions-data";
import { requirePageActor } from "@/lib/server/session";
import { ConvertApplication } from "@/components/admissions/convert-application";

export default async function AdmissionsPage({ params, searchParams }: LocaleProps & {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const locale = await readLocale(params);
  const actor = await requirePageActor(locale);
  const { q } = await searchParams;
  const search = typeof q === "string" ? q : "";
  const applications = await listApplications(actor, search);

  return (
    <section className="admissions-flow" lang="en">
      <h1>Admissions</h1>
      <Link className="admissions-link" href={`/${locale}/admissions/rollover`}>Year rollover</Link>
      <form className="admissions-controls">
        <label>Search applications <input name="q" defaultValue={search} maxLength={100} /></label>
        <button type="submit">Search</button>
      </form>
      {applications.length === 0 ? <p>No matching applications.</p> : (
        <ul className="admissions-list">
          {applications.map((application) => (
            <li key={application.id}>
              <h2>{application.name}</h2>
              <p className="capitalize">{application.status.replaceAll("_", " ")}</p>
              {actor.can_approve && application.status === "accepted" && (
                <ConvertApplication applicationId={application.id} locale={locale} />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
