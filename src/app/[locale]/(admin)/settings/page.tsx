import Link from "next/link";
import { SettingsForm } from "@/components/tenancy/settings-form";
import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { requirePageActor } from "@/lib/server/session";
import { describeSession, listCampuses, readSchool, readCampusOverview } from "@/lib/server/tenancy";
import { permits } from "@/lib/tenancy-permissions";
import { offlineSyncEnabled,workspaceScope } from "@/lib/server/offline-sync";
import { offlineCopy } from "@/lib/i18n/offline";

export default async function SettingsPage({ params }: LocaleProps) {
  const locale = await readLocale(params);
  const actor = await requirePageActor(locale, "session");
  const [session, school, campuses] = await Promise.all([describeSession(actor), readSchool(actor), listCampuses(actor)]);
  const owner = permits(actor.role, "tenant:manage");
  const overview = owner ? await readCampusOverview(actor) : null;
  const labels = locale === "ur" ? {
    overview: "مجاز کیمپس کا جائزہ", students: "فعال طلبہ", members: "فعال ارکان",
    admissions: "داخلے", enabled: "دستیاب", disabled: "دستیاب نہیں", total: "کل",
  } : {
    overview: "Authorized campus overview", students: "Active students", members: "Active members",
    admissions: "Admissions", enabled: "Available", disabled: "Unavailable", total: "Total",
  };
  const current = session.scopes.find((scope) => scope.campusId === actor.campus_id && scope.schoolId === actor.school_id);
  return (
    <section className="admissions-flow" lang="en">
      <h1>Settings</h1>
      <section className="admissions-flow" aria-labelledby="tenant-scope">
        <h2 id="tenant-scope">Active school and campus</h2>
        <p>{current?.schoolName} · {current?.campusName}</p>
        {session.scopes.filter((scope) => scope !== current).map((scope) => (
          <SettingsForm key={scope.campusId} endpoint="/api/v1/auth/session" offlineScope={offlineSyncEnabled()?workspaceScope(actor):undefined} locale={locale}
            label={`Switch to ${scope.schoolName}, ${scope.campusName}`} redirectTo={`/${locale}/settings`}>
            <input type="hidden" name="schoolId" value={scope.schoolId} />
            <input type="hidden" name="campusId" value={scope.campusId} />
          </SettingsForm>
        ))}
      </section>
      {owner && (
        <section className="admissions-flow" aria-labelledby="tenant-profile">
          <h2 id="tenant-profile">School profile</h2>
          <SettingsForm endpoint="/api/v1/schools" method="PATCH" label="Save school profile">
            <label>School name <input name="name" defaultValue={school.name} maxLength={150} required /></label>
            <label>Legal name <input name="legalName" defaultValue={school.legalName ?? ""} maxLength={150} /></label>
            <label>Contact <input name="contact" defaultValue={school.contact ?? ""} maxLength={200} /></label>
            <label>Currency <input name="currency" defaultValue={school.currency} minLength={3} maxLength={3} required /></label>
            <label>Time zone <input name="timezone" defaultValue={school.timezone} maxLength={80} required /></label>
            <label>Default language
              <select name="locale" defaultValue={school.locale}>
                <option value="en">English</option><option value="ur">Urdu</option>
              </select>
            </label>
          </SettingsForm>
        </section>
      )}
      <section className="admissions-flow" aria-labelledby="tenant-campuses">
        <h2 id="tenant-campuses">Campuses</h2>
        <ul className="admissions-list">
          {campuses.map((campus) => (
            <li key={campus.id}>
              <p>{campus.name} · {campus.code}{campus.isDefault ? " · Default" : ""}{campus.active ? "" : " · Archived"}</p>
              {owner && campus.active && !campus.isDefault && (
                <details>
                  <summary>Manage {campus.name}</summary>
                  <SettingsForm endpoint="/api/v1/campuses" action="archive" targetId={campus.id} label={`Archive ${campus.name}`} />
                </details>
              )}
            </li>
          ))}
        </ul>
        {owner && <SettingsForm endpoint="/api/v1/campuses" action="create" label="Create campus">
          <label>Campus code <input name="code" maxLength={32} required /></label>
          <label>Campus name <input name="name" maxLength={150} required /></label>
          <label>Campus contact <input name="contact" maxLength={200} /></label>
        </SettingsForm>}
      </section>
      {overview && (
        <section className="admissions-flow" aria-labelledby="tenant-overview" lang={locale}>
          <h2 id="tenant-overview">{labels.overview}</h2>
          <p>{labels.admissions}: {overview.admissionsEnabled ? labels.enabled : labels.disabled}</p>
          <ul className="admissions-list">
            {overview.campuses.map((campus) => (
              <li key={campus.id}>
                <h3>{campus.name}</h3>
                <p>{labels.students}: {campus.activeStudents} · {labels.members}: {campus.activeMembers}</p>
              </li>
            ))}
          </ul>
          <p>{labels.total}: {labels.students}: {overview.totals.activeStudents} · {labels.members}: {overview.totals.activeMembers}</p>
        </section>
      )}
      {owner && <Link className="admissions-link" href={`/${locale}/settings/roles`}>Manage campus roles</Link>}
      {actor.admissions_enabled && permits(actor.role, "admissions") &&
        <Link className="admissions-link" href={`/${locale}/admissions`}>Admissions</Link>}
      {offlineSyncEnabled() && <Link className="admissions-link" href={`/${locale}/settings/sync`}>{offlineCopy[locale].title}</Link>}
      <SettingsForm endpoint="/api/v1/auth/logout" offlineScope={offlineSyncEnabled()?workspaceScope(actor):undefined} locale={locale} label="Sign out" redirectTo={`/${locale}/login`} />
    </section>
  );
}
