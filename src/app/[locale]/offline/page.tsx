import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { workspace } from "@/lib/i18n/workspace";
import { OfflineShell } from "@/components/offline/offline-shell";

export default async function OfflinePage({ params }: LocaleProps) {
  const locale=await readLocale(params);
  const { offline, reconnect } = workspace[locale];

  return (
    <main className="workspace-content">
      <h1>{offline}</h1>
      <p>{reconnect}</p>
      <OfflineShell locale={locale}/>
    </main>
  );
}
