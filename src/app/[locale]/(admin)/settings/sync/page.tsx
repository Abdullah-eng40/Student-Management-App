import Link from "next/link";
import { notFound } from "next/navigation";
import { DevicePanel } from "@/components/offline/device-panel";
import { SaveClassCalendar } from "@/components/offline/catalog-cache";
import { readLocale,type LocaleProps } from "@/lib/i18n/locale-params";
import { offlineCopy } from "@/lib/i18n/offline";
import { classesCatalogEnabled, requirePageActor } from "@/lib/server/session";
import { getSchoolDay } from "@/lib/server/catalog-read";
import { offlineRosterClasses,offlineSyncEnabled,workspaceScope } from "@/lib/server/offline-sync";
import { permits } from "@/lib/tenancy-permissions";

export const dynamic="force-dynamic";
export default async function SyncSettings({params}:LocaleProps){
  if(!offlineSyncEnabled())notFound();
  const locale=await readLocale(params);
  const actor=await requirePageActor(locale,"session");
  const classes=permits(actor.role,"student-records")?await offlineRosterClasses(actor):[];
  const calendar = classesCatalogEnabled() && permits(actor.role,"catalog") ? await getSchoolDay(actor) : null;
  return <section className="admissions-flow">
    <h1>{offlineCopy[locale].title}</h1>
    <DevicePanel scope={workspaceScope(actor)} locale={locale} rosterClasses={classes}/>
    {calendar && <SaveClassCalendar scope={workspaceScope(actor)} locale={locale} today={calendar.today}/> }
    <Link className="admissions-link" href={`/${locale}/settings`}>{offlineCopy[locale].back}</Link>
  </section>;
}
