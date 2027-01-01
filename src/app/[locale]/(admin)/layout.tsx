import type { ReactNode } from "react";
import { BottomNavigation } from "@/components/layout/bottom-navigation";
import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { workspace } from "@/lib/i18n/workspace";
import { OfflineRunner } from "@/components/offline/offline-runner";
import { offlineSyncEnabled } from "@/lib/server/offline-sync";

export default async function AdminLayout({ children, params }: LocaleProps & { children: ReactNode }) {
  const locale = await readLocale(params);

  return (
    <div className="workspace-shell">
      {offlineSyncEnabled()&&<OfflineRunner/>}
      <a className="skip-link" href="#main">{workspace[locale].skip}</a>
      <main className="workspace-content" id="main" tabIndex={-1}>{children}</main>
      <BottomNavigation locale={locale} />
    </div>
  );
}
