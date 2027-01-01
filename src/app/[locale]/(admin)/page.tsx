import Link from "next/link";
import { workspacePage } from "@/components/layout/workspace-page";
import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { admissionsCopy } from "@/lib/i18n/admissions";
import { getActor } from "@/lib/server/session";
import { permits } from "@/lib/tenancy-permissions";

const Home = workspacePage("home");
export default async function HomePage({ params }: LocaleProps) {
  const locale = await readLocale(params);
  const copy = admissionsCopy(locale);
  const actor = await getActor();
  return (
    <>
      <Home params={params} />
      {actor?.admissions_enabled && permits(actor.role, "admissions") ? (
        <section className="admissions-flow admissions-home-entry" aria-labelledby="admissions-entry">
          <h2 id="admissions-entry">{copy.admissions}</h2><p>{copy.openAdmissions}</p>
          <Link className="admissions-link" href={`/${locale}/admissions`}>{copy.admissions}</Link>
        </section>
      ) : !actor ? <Link className="admissions-link inline-block" href={`/${locale}/login`}>{copy.signIn}</Link> : null}
    </>
  );
}
