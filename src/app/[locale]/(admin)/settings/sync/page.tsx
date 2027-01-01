import Link from "next/link";
import { notFound } from "next/navigation";
import { DevicePanel } from "@/components/offline/device-panel";
import { readLocale,type LocaleProps } from "@/lib/i18n/locale-params";
import { offlineCopy } from "@/lib/i18n/offline";
import { requirePageActor } from "@/lib/server/session";
import { offlineSyncEnabled,workspaceScope } from "@/lib/server/offline-sync";

export const dynamic="force-dynamic";
export default async function SyncSettings({params}:LocaleProps){
  if(!offlineSyncEnabled())notFound();
  const locale=await readLocale(params);
  const actor=await requirePageActor(locale,"session");
  return <section className="admissions-flow">
    <h1>{offlineCopy[locale].title}</h1>
    <DevicePanel scope={workspaceScope(actor)} locale={locale}/>
    <Link className="admissions-link" href={`/${locale}/settings`}>{offlineCopy[locale].back}</Link>
  </section>;
}
