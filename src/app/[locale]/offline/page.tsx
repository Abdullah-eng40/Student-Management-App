import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { workspace } from "@/lib/i18n/workspace";

export default async function OfflinePage({ params }: LocaleProps) {
  const { offline, reconnect } = workspace[await readLocale(params)];

  return (
    <main className="workspace-content">
      <h1>{offline}</h1>
      <p>{reconnect}</p>
    </main>
  );
}
